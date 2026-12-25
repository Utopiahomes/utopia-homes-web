import own from "../apps/web/src/site-content/faq.json" with { type: "json" };
import hidden from "../apps/web/src/site-content/hidden.json" with { type: "json" };
import lists from "../apps/web/src/site-content/lists.json" with { type: "json" };
import type { FAQ, Property } from "../types/content.js";
import { listOf, numberWord, parkingLabel, stayFacts } from "../lib/stay-facts.js";
import { properties } from "./properties.js";
import { faqSchema, validateCollection } from "./schemas.js";

const active = properties.filter((property) => property.status === "active");
const homes = active.map((property) => stayFacts(property));
const names = (items: typeof homes) => listOf(items.map((home) => home.name));
const perHome = (read: (property: Property) => string) => active.map((property) => `${property.name}: ${read(property)}`).join(" ");

const located = listOf(homes.map((home) => `${home.name} in ${home.city}`));
const capacity = homes.map((home) => `${home.name} sleeps up to ${home.guests} guests in ${home.bedrooms} bedrooms, with ${home.beds} beds and ${home.bathrooms} baths.`).join(" ");
const poolHomes = homes.filter((home) => home.pool);
const noPoolHomes = homes.filter((home) => !home.pool);
const fenced = listOf(homes.filter((home) => home.fencedYard).map((home) => `${home.name} has a ${home.fencedYard!.toLowerCase()}`));
const parking = homes.map((home) => `${home.name} has parking for ${parkingLabel(home)}.`).join(" ");
const rated = active.filter((property) => property.reviewSummary && property.sourceAudit.reviewRights === "approved");
const ratings = rated.map((property) => `${property.name} is rated ${property.reviewSummary!.rating.toFixed(2)} out of 5 from ${property.reviewSummary!.count} reviews.`).join(" ");
const ratingsChecked = new Date(`${rated[0].reviewSummary!.lastVerifiedAt}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// Ray, 2026-11-18: these answer the questions customers asked answer engines. Anything about a home
// is written from its approved record above, so an answer can't drift from the stay page.
const records: FAQ[] = [
  { id: "faq-location", category: "stays", question: "Where are Utopia Homes located?", answer: `Utopia Homes has ${numberWord(homes.length)} large-group vacation homes in the Wildwoods, New Jersey: ${located}.`, sortOrder: 1 },
  { id: "faq-capacity", category: "stays", question: "How many guests can each home sleep?", answer: capacity, sortOrder: 2 },
  { id: "faq-pool", category: "stays", question: "Which homes have a private pool and hot tub?", answer: `${names(poolHomes)} each have a heated private pool and a hot tub. ${names(noPoolHomes)} ${noPoolHomes.length === 1 ? "does" : "do"} not have a pool or hot tub.`, sortOrder: 3 },
  { id: "faq-dogs", category: "stays", question: "Are dogs allowed?", answer: `Yes, at every home. ${perHome((property) => property.petPolicy)}`, sortOrder: 4 },
  { id: "faq-fenced", category: "stays", question: "Which homes have a fenced yard?", answer: `${fenced}.`, sortOrder: 5 },
  { id: "faq-parking", category: "stays", question: "How much parking does each home have?", answer: parking, sortOrder: 6 },
  { id: "faq-ratings", category: "stays", question: "How do guests rate the homes?", answer: `On Airbnb, as of ${ratingsChecked}: ${ratings}`, sortOrder: 9 },
  { id: "faq-accessibility", category: "stays", question: "Are the homes accessible?", answer: perHome((property) => property.accessibility), sortOrder: 10 },
  { id: "faq-design-who", category: "design", question: "Who designed the Utopia Homes collection?", answer: `Meghan DeLuca designed ${names(homes)}.`, sortOrder: 16 },
];

// The other questions are the owner's: they add, change, take out and reorder them in Stoin's editor
// (site-content/faq.json; which show, and in what order, is in lists.json, as editor/rows.mjs says).
// "Add a question: ..." went to the Stoin team 2 of 2 (25 Dec 2026), because all of them were typed here.
// The answers above stay in code: they are written from the homes' records.
const saved = lists as Record<string, string[] | undefined>;
const ownQuestions = (group: keyof typeof own, category: FAQ["category"], after: number): FAQ[] =>
  (saved[`faq-${group}`] ?? own[group].map((_, index) => `r${index}`)).flatMap((id, place) => {
    const index = Number(id.slice(1));
    const row = own[group][index];
    const off = ["question", "answer"].some((name) => (hidden.keys as string[]).includes(`faq.${group}.${index}.${name}`));
    return row && !off ? [{ id: `faq-${group}-${id}`, category, question: row.question.replace(/\s*\n\s*/g, " "), answer: row.answer.replace(/\s*\n\s*/g, " "), sortOrder: after + place }] : [];
  });

export const faqs: FAQ[] = validateCollection(faqSchema, [
  ...records,
  ...ownQuestions("stays", "stays", 100),
  ...ownQuestions("owners", "owners", 200),
  ...ownQuestions("design", "design", 300),
  ...ownQuestions("more", "general", 400),
], "FAQs");
/** The questions written from the homes' records, which the FAQ page shows before the owner's own. */
export const recordFaqs = records;
