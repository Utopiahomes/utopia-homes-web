import { z } from "astro/zod";
import { iconNames } from "./icons";
import { isDay } from "./last-day.mjs";
import { motionEffects } from "./motion";
import { videoEmbed } from "./video";
import { SPOT } from "../../editor/spot-line.mjs";

// The shape of every wording file in src/site-content. Keys and list lengths are locked here;
// only the wording itself can change without a code change.

const text = z
  .string({ error: (issue) => (issue.input === undefined ? "is missing" : "must be wording in quotes") })
  .min(1, "must not be empty")
  .refine((value) => !/[<>]/.test(value), "must be plain wording without < or >");

// A photo on the page: a file in public/images. The owner's editor replaces it by uploading a new one.
const photo = z
  .string({ error: (issue) => (issue.input === undefined ? "is missing" : "must be a photo path in quotes") })
  .regex(/^\/images\/[\w\-./]+\.(?:jpe?g|png|webp)$/, "must be a photo in /images, like /images/home/wildwoods-beach-summer.jpg");

// A link on a button the owner adds: a page on this site, a web address, an email
// address, or a phone number: "add a button that calls us" was passed to the Stoin team, 2 of 2 (26 Dec 2026).
const link = z
  .string({ error: (issue) => (issue.input === undefined ? "is missing" : "must be a link in quotes") })
  .regex(/^(?:\/(?!\/)[\w\-./#?=&]*|https:\/\/[^\s<>"]+|mailto:[^\s<>"]+|tel:[+\d\s().-]+)$/, "must start with /, https://, mailto: or tel:");
const optionalText = text.optional();
const phoneNumber = text.regex(/^\+?[\d ().-]{7,24}$/, "must be a phone number");
// A social link in the footer; an empty one is hidden.
const socialLink = z.union([z.literal(""), z.string().regex(/^https:\/\/[^\s<>"]+$/, "must start with https://")]);
// A video: a YouTube, Vimeo or Loom link (lib/video.ts). Empty until the owner pastes one.
const video = z
  .string()
  .refine((value) => value === "" || videoEmbed(value) !== "", "must be a YouTube, Vimeo or Loom link")
  .optional();
// A form field's type (custom forms, 2026-11-29); "file" attaches files (up to 10 MB each).
export const formFieldKinds = ["text", "email", "phone", "textarea", "select", "checkbox", "date", "file"] as const;
const sectionId = z.string().regex(/^[a-z][\w-]{0,40}$/, "must be a short section name");

const group = <Shape extends z.ZodRawShape>(shape: Shape) => z.strictObject(shape);

// The Story section (Ray, 2026-11-30, after the Utopia site's artist): one statement per screen;
// each scene a colour, art behind its words and art in front of them. The art in front is painted in
// the next scene's colour, so the next scene grows out of its silhouette instead of a straight line.
// Built-in art is in public/story (scripts/story-art.py); an uploaded picture (a transparent PNG
// from an artist) can stand in front instead.
export const storyTones = ["dark", "light", "main", "red"] as const;
export const storyWords = ["own", "red", "main"] as const;
export const storyArt = ["none", "skyline-far", "skyline-near", "crowd", "hands", "neighborhood", "boardwalk", "beach-houses", "waves"] as const;
// "sideways": the statement runs as a band sliding left as you scroll (Ray, 2026-12-01).
export const storyMoves = ["still", "sideways"] as const;

const list = <Item extends z.ZodType>(item: Item, length: number) =>
  z.array(item).length(length, `must keep exactly ${length} items`);

// Rows the owner adds to, takes out and reorders (editor/row-lists.mjs names each such list). A row
// taken out stays in the file, so this is how many are kept, not how many show.
const ownRows = <Item extends z.ZodType>(item: Item) => z.array(item).min(1, "must keep at least one row").max(40, "must have up to 40 rows");
const questions = ownRows(group({ question: text, answer: text }));

// The Slider's, the picture's and the gallery's settings (27 Dec 2026, the editor's ten words).
export const sliderDirections = ["left", "right", "up", "down"] as const;
export const sliderShows = ["1", "2", "3"] as const;
// "still" moves only when someone presses an arrow or swipes.
export const sliderSpeeds = ["slow", "normal", "fast", "still"] as const;
// A section's own cards shown one after the other instead of side by side (lib/slider.ts, layout.json "slider").
const SLIDER_LOOK = /^(?:left|right|up|down) [123] (?:slow|normal|fast|still)$/;
export const photoLooks = ["left", "right", "wide"] as const;
export const galleryAcross = ["2", "3", "4"] as const;
// How much of the row it takes, at which side, and a picture's shape: what the owner painted (28 Dec 2026).
export const partShares = ["30", "40", "50", "60", "70", "80", "90"] as const;
export const partSides = ["left", "center", "right"] as const;
export const reviewStars = ["5", "4", "3", "2", "1"] as const;
export const partShapes = ["banner", "wide", "standard", "square", "tall"] as const;
const shareField = { name: "share", kind: "choice", label: "Width (percent)", choices: partShares, optional: true } as const;
const sideField = { name: "side", kind: "choice", label: "Side", choices: partSides, optional: true } as const;
const shapeField = { name: "shape", kind: "choice", label: "Shape", choices: partShapes, optional: true } as const;
// The line or photo it sits beside or replaces (editor/spots.mjs); without one it stands between two sections.
const spotField = { name: "spot", kind: "setting", optional: true } as const;
const painted = { share: z.enum(partShares).optional(), side: z.enum(partSides).optional(), spot: z.string().regex(SPOT, "must name a line or photo of this page").optional() };
// A section's background, by the names Stoin's editor uses (site_editor_kinds.BACKGROUNDS).
export const sectionBackgrounds = ["plain", "soft", "main", "dark", "extra"] as const;

// Sections the owner can add in the editor. Stoin's editor reads this list from the edit copy, so the
// catalog lives here with the site: fields are text, photo or link.
export const blockCatalog = [
  {
    type: "text",
    label: "Heading and text",
    fields: [{ name: "eyebrow", kind: "text", optional: true }, { name: "title", kind: "text" }, { name: "body", kind: "text" }, shareField, sideField, spotField],
    sample: { type: "text", eyebrow: "New section", title: "A new heading", body: "Write what this section should say." },
  },
  {
    type: "photo",
    label: "Photo with text",
    // The words are optional since 27 Dec 2026: a picture can be just a picture.
    fields: [{ name: "look", kind: "choice", label: "Where the picture is", choices: photoLooks, optional: true }, { name: "photo", kind: "photo" }, { name: "photoAlt", kind: "text" }, { name: "eyebrow", kind: "text", optional: true }, { name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, shareField, sideField, shapeField, spotField],
    sample: { type: "photo", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo", eyebrow: "New section", title: "A new heading", body: "Write what this section should say." },
  },
  {
    type: "quote",
    label: "Quote",
    fields: [{ name: "quote", kind: "text" }, { name: "attribution", kind: "text", optional: true }],
    sample: { type: "quote", quote: "A sentence worth remembering.", attribution: "Who said it" },
  },
  {
    type: "video",
    label: "Video",
    fields: [{ name: "video", kind: "video", optional: true }, { name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, shareField, sideField, spotField],
    sample: { type: "video", video: "", title: "A short video", body: "Say what the video shows." },
  },
  {
    type: "cta",
    label: "Call to action",
    // Just a button, or one with words beside it (27 Dec 2026).
    fields: [{ name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, { name: "button", kind: "text" }, { name: "link", kind: "link", tel: true }, shareField, sideField, spotField],
    sample: { type: "cta", title: "Ready to talk?", body: "Tell people what happens next.", button: "Get in touch", link: "/#contact-info" },
  },
  {
    type: "contact",
    label: "Contact form",
    fields: [{ name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, { name: "button", kind: "text" }, { name: "success", kind: "text" }, shareField, sideField, spotField],
    // Its fields, any number (custom forms, 2026-11-29): a label, a type, required or not, and a
    // dropdown's choices ("a | b | c").
    items: {
      label: "Field",
      min: 1,
      max: 20,
      fields: [
        { name: "label", kind: "text" },
        { name: "kind", kind: "choice", label: "Type", choices: formFieldKinds },
        { name: "required", kind: "choice", label: "Required", choices: ["yes", "no"] },
        { name: "options", kind: "text", optional: true },
      ],
      sample: { label: "A new field", kind: "text", required: "no" },
    },
    sample: {
      type: "contact",
      title: "Get in touch",
      body: "Send us a note and we'll get back to you.",
      button: "Send",
      success: "Thanks. Your message is on its way, and we'll be in touch soon.",
      items: [
        { id: "r9001", label: "Name", kind: "text", required: "yes" },
        { id: "r9002", label: "Email", kind: "email", required: "yes" },
        { id: "r9003", label: "Phone", kind: "phone", required: "no" },
        { id: "r9004", label: "Message", kind: "textarea", required: "yes" },
      ],
    },
  },
  {
    type: "booking",
    label: "Booking",
    fields: [{ name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }, { name: "button", kind: "text" }, { name: "link", kind: "link" }],
    sample: { type: "booking", title: "Book a time", body: "Pick a time that works for you.", button: "See open times", link: "https://cal.com/" },
  },
  // A map (2026-12-12, Ray: "Build it" for forms/map/video in the walkthrough): the address on a
  // map from Google's free embed (no key) and a Get directions button. The address is plain text.
  {
    type: "map",
    label: "Map",
    fields: [{ name: "title", kind: "text", optional: true }, { name: "address", kind: "text" }, { name: "body", kind: "text", optional: true }, { name: "button", kind: "text" }, shareField, sideField, spotField],
    sample: { type: "map", title: "Find us", address: "Wildwood, NJ", body: "Steps from the beach and the boardwalk.", button: "Get directions" },
  },
  {
    type: "icons",
    label: "Icon grid",
    fields: [{ name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }],
    items: {
      label: "Item",
      min: 1,
      max: 12,
      fields: [{ name: "icon", kind: "icon", choices: iconNames }, { name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }],
      sample: { icon: "star", title: "A new point", body: "Say what this point means." },
    },
    sample: {
      type: "icons",
      title: "What we do",
      items: [
        { id: "r1001", icon: "home", title: "First point", body: "Say what this point means." },
        { id: "r1002", icon: "people", title: "Second point", body: "Say what this point means." },
        { id: "r1003", icon: "growth", title: "Third point", body: "Say what this point means." },
      ],
    },
  },
  {
    type: "steps",
    label: "Numbered steps",
    fields: [{ name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }],
    items: {
      label: "Step",
      min: 1,
      max: 12,
      fields: [{ name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }],
      sample: { title: "A new step", body: "Say what happens in this step." },
    },
    sample: {
      type: "steps",
      title: "How it works",
      items: [
        { id: "r2001", title: "First step", body: "Say what happens first." },
        { id: "r2002", title: "Second step", body: "Say what happens next." },
        { id: "r2003", title: "Third step", body: "Say how it ends." },
      ],
    },
  },
  {
    type: "checklist",
    label: "Checklist",
    fields: [{ name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }],
    items: {
      label: "Point",
      min: 1,
      max: 16,
      fields: [{ name: "text", kind: "text" }],
      sample: { text: "A new point" },
    },
    sample: {
      type: "checklist",
      title: "What you get",
      items: [
        { id: "r3001", text: "First point" },
        { id: "r3002", text: "Second point" },
        { id: "r3003", text: "Third point" },
      ],
    },
  },
  {
    type: "faq",
    label: "Questions and answers",
    fields: [{ name: "title", kind: "text", optional: true }, shareField, sideField, spotField],
    items: {
      label: "Question",
      min: 1,
      max: 20,
      fields: [{ name: "question", kind: "text" }, { name: "answer", kind: "text" }],
      sample: { question: "A new question?", answer: "Its answer." },
    },
    sample: {
      type: "faq",
      title: "Questions",
      items: [
        { id: "r4001", question: "A question people ask?", answer: "Its answer." },
        { id: "r4002", question: "Another question?", answer: "Its answer." },
      ],
    },
  },
  {
    type: "cards",
    slides: true,
    label: "Cards with photos",
    fields: [{ name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, shareField, sideField, spotField],
    items: {
      label: "Card",
      min: 1,
      max: 9,
      fields: [{ name: "photo", kind: "photo" }, { name: "photoAlt", kind: "text" }, { name: "title", kind: "text" }, { name: "body", kind: "text", optional: true }, { name: "link", kind: "link", tel: true, optional: true, asked: true }],
      sample: { photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo", title: "A new card", body: "Say what this card is about." },
    },
    sample: {
      type: "cards",
      title: "Featured",
      items: [
        { id: "r5001", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo", title: "First card", body: "Say what this card is about." },
        { id: "r5002", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo", title: "Second card", body: "Say what this card is about." },
        { id: "r5003", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo", title: "Third card", body: "Say what this card is about." },
      ],
    },
  },
  {
    type: "gallery",
    slides: true,
    label: "Photo gallery",
    fields: [{ name: "title", kind: "text", optional: true }, { name: "across", kind: "choice", label: "Pictures across", choices: galleryAcross, optional: true }, shareField, sideField, spotField],
    items: {
      label: "Photo",
      min: 1,
      max: 16,
      fields: [{ name: "photo", kind: "photo" }, { name: "photoAlt", kind: "text" }],
      sample: { photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
    },
    sample: {
      type: "gallery",
      title: "Gallery",
      items: [
        { id: "r6001", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
        { id: "r6002", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
        { id: "r6003", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
      ],
    },
  },
  // Slides that move by themselves (lib/slider.ts, 27 Dec 2026). Each has any of a photo, a video, words and a
  // link (28 Dec 2026): Ray asked for his homes in a slider "which would include the text", and it held only photos.
  {
    type: "slider",
    label: "Slider",
    fields: [
      { name: "title", kind: "text", optional: true },
      { name: "direction", kind: "choice", label: "Moves", choices: sliderDirections, optional: true },
      { name: "show", kind: "choice", label: "Pictures at once", choices: sliderShows, optional: true },
      { name: "speed", kind: "choice", label: "Speed", choices: sliderSpeeds, optional: true }, shareField, sideField, shapeField, spotField],
    items: {
      label: "Slide",
      min: 1,
      max: 16,
      fields: [{ name: "photo", kind: "photo", optional: true }, { name: "photoAlt", kind: "text", optional: true }, { name: "title", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }, { name: "video", kind: "video", optional: true, asked: true }, { name: "link", kind: "link", tel: true, optional: true, asked: true }],
      sample: { photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
    },
    sample: {
      type: "slider",
      direction: "left",
      show: "1",
      speed: "normal",
      items: [
        { id: "r6501", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
        { id: "r6502", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
        { id: "r6503", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Describe the photo" },
      ],
    },
  },
  {
    type: "story",
    label: "Story (one statement per screen)",
    fields: [],
    items: {
      label: "Scene",
      min: 1,
      max: 12,
      fields: [
        { name: "title", kind: "text" },
        { name: "body", kind: "text", optional: true },
        { name: "tone", kind: "choice", label: "Colour", choices: storyTones },
        { name: "words", kind: "choice", label: "Words colour", choices: storyWords },
        { name: "back", kind: "choice", label: "Art behind the words", choices: storyArt },
        { name: "front", kind: "choice", label: "Art in front (the edge into the next scene)", choices: storyArt },
        { name: "move", kind: "choice", label: "Words move", choices: storyMoves },
        { name: "photo", kind: "photo", optional: true },
        { name: "photoAlt", kind: "text", optional: true },
      ],
      sample: { title: "A new statement", tone: "dark", words: "own", back: "none", front: "none" },
    },
    sample: {
      type: "story",
      items: [
        { id: "r5101", title: "Every story has a giant.", tone: "dark", words: "red", back: "skyline-far", front: "skyline-near" },
        { id: "r5102", title: "And the people who carry it.", tone: "light", words: "own", back: "none", front: "crowd" },
        { id: "r5103", title: "Then something changes.", body: "Say what you changed, in a sentence or two.", tone: "main", words: "own", back: "none", front: "neighborhood" },
      ],
    },
  },
  {
    type: "team",
    slides: true,
    label: "Team",
    fields: [{ name: "title", kind: "text", optional: true }, shareField, sideField, spotField],
    items: {
      label: "Person",
      min: 1,
      max: 12,
      fields: [{ name: "photo", kind: "photo" }, { name: "photoAlt", kind: "text" }, { name: "name", kind: "text" }, { name: "role", kind: "text", optional: true }, { name: "body", kind: "text", optional: true }],
      sample: { photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Portrait", name: "A new person", role: "Their role" },
    },
    sample: {
      type: "team",
      title: "Our team",
      items: [{ id: "r7001", photo: "/images/home/wildwoods-beach-summer.jpg", photoAlt: "Portrait", name: "Name", role: "Role", body: "A line about them." }],
    },
  },
  // What customers said (28 Dec 2026, the editor's second ten words). Its rows start as our examples, which the
  // editor asks about before a Publish: nobody's words are made up for them.
  {
    type: "reviews",
    slides: true,
    label: "Reviews",
    fields: [{ name: "title", kind: "text", optional: true }, shareField, sideField, spotField],
    items: {
      label: "Review",
      min: 1,
      max: 12,
      fields: [{ name: "quote", kind: "text" }, { name: "name", kind: "text" }, { name: "from", kind: "text", optional: true }, { name: "stars", kind: "choice", label: "Stars", choices: reviewStars, optional: true }],
      sample: { quote: "Write what they said.", name: "A new customer" },
    },
    sample: {
      type: "reviews",
      title: "What people say",
      items: [{ id: "r7501", quote: "Write what they said.", name: "A new customer" }],
    },
  },
] as const;

// A row's id: made by Stoin's editor when the row is added (site_editor_kinds.new_row_id).
const rowId = z.string().regex(/^r[0-9a-f]{4,12}$/, "must be a row id like r1a2b3c");
const icon = z.string().regex(/^[a-z][a-z0-9-]{0,30}$/, "must be an icon name");
const rows = <Shape extends z.ZodRawShape>(shape: Shape, max: number) =>
  z.array(group({ id: rowId, ...shape })).min(1, "must keep at least one row").max(max, `must have up to ${max} rows`);

const addedBlock = z.discriminatedUnion("type", [
  group({ type: z.literal("text"), ...painted, eyebrow: optionalText, title: text, body: text }),
  group({ type: z.literal("photo"), ...painted, shape: z.enum(partShapes).optional(), look: z.enum(photoLooks).optional(), photo, photoAlt: text, eyebrow: optionalText, title: optionalText, body: optionalText }),
  group({ type: z.literal("quote"), quote: text, attribution: optionalText }),
  group({ type: z.literal("cta"), ...painted, title: optionalText, body: optionalText, button: text, link }),
  group({ type: z.literal("contact"), ...painted, title: optionalText, body: optionalText, button: text, success: text, items: rows({ label: text, kind: z.enum(formFieldKinds), required: z.enum(["yes", "no"]), options: optionalText }, 20).optional() }),
  group({ type: z.literal("booking"), title: text, body: optionalText, button: text, link }),
  group({ type: z.literal("video"), ...painted, video, title: optionalText, body: optionalText }),
  group({ type: z.literal("map"), ...painted, title: optionalText, address: text, body: optionalText, button: text }),
  group({ type: z.literal("icons"), title: optionalText, body: optionalText, items: rows({ icon, title: text, body: optionalText }, 12) }),
  group({ type: z.literal("steps"), title: text, body: optionalText, items: rows({ title: text, body: optionalText }, 12) }),
  group({ type: z.literal("checklist"), title: text, body: optionalText, items: rows({ text }, 16) }),
  group({ type: z.literal("faq"), ...painted, title: optionalText, items: rows({ question: text, answer: text }, 20) }),
  group({ type: z.literal("cards"), ...painted, title: optionalText, body: optionalText, items: rows({ photo, photoAlt: text, title: text, body: optionalText, link: link.optional() }, 9) }),
  group({ type: z.literal("gallery"), ...painted, title: optionalText, across: z.enum(galleryAcross).optional(), items: rows({ photo, photoAlt: text }, 16) }),
  group({ type: z.literal("slider"), ...painted, shape: z.enum(partShapes).optional(), title: optionalText, direction: z.enum(sliderDirections).optional(), show: z.enum(sliderShows).optional(), speed: z.enum(sliderSpeeds).optional(), items: rows({ photo: photo.optional(), photoAlt: optionalText, title: optionalText, body: optionalText, video, link: link.optional() }, 16) }),
  group({ type: z.literal("reviews"), ...painted, title: optionalText, items: rows({ quote: text, name: text, from: optionalText, stars: z.enum(reviewStars).optional() }, 12) }),
  group({ type: z.literal("team"), ...painted, title: optionalText, items: rows({ photo, photoAlt: text, name: text, role: optionalText, body: optionalText }, 12) }),
  group({
    type: z.literal("story"),
    items: rows({ title: text, body: optionalText, tone: z.enum(storyTones), words: z.enum(storyWords).optional(), back: z.enum(storyArt).optional(), front: z.enum(storyArt).optional(), move: z.enum(storyMoves).optional(), photo: photo.optional(), photoAlt: optionalText }, 12),
  }),
  // A film (lib/films.ts, 2026-12-01): a drawn story played while the screen holds still. Its rows are
  // its lines, in order; a film with more lines than rows keeps its own words for the rest.
  group({ type: z.literal("film"), film: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/, "must be a film's name"), sign: optionalText, items: rows({ title: text }, 8) }),
  // A section written on another page, shown here as it is (editor/placed.mjs, 2026-12-23).
  group({ type: z.literal("placed"), page: z.string().regex(/^[a-z][\w-]{0,79}$/, "must be a page's name"), section: sectionId }),
]);
export type AddedBlock = z.infer<typeof addedBlock>;

const pageLayout = group({
  order: z.array(sectionId).max(40),
  hidden: z.array(sectionId).max(40),
  // A section's last day on the website, "2027-01-03" (lib/last-day.mjs). Only the ones with one.
  until: z.record(sectionId, z.string().refine(isDay, "must be a day like 2027-01-03")).optional(),
  added: z.record(sectionId, addedBlock),
  // How each section comes into view (lib/motion.ts); sections not listed use their default.
  motion: z.record(sectionId, z.enum(motionEffects)).optional(),
  // Each section's background (styles/added.css); sections not listed keep their own.
  background: z.record(sectionId, z.enum(sectionBackgrounds)).optional(),
  // The section styles Stoin's editor and Lucy set (the starter's, 2026-12-09/10), accepted so an
  // owner's choice never breaks the build (2026-12-12: Dan's photo width stopped every SRP
  // publish). This site doesn't draw them yet.
  align: z.record(sectionId, z.enum(["left", "center", "right"])).optional(),
  slider: z.record(sectionId, z.string().regex(SLIDER_LOOK, "must be like \"left 1 slow\"")).optional(),
  column: z.record(sectionId, z.enum(["left", "right"])).optional(),
  headingColor: z.record(sectionId, z.string().regex(/^#[0-9a-f]{6}$/i)).optional(),
  wordsColor: z.record(sectionId, z.string().regex(/^#[0-9a-f]{6}$/i)).optional(),
  photoWidth: z.record(sectionId, z.number().int().min(20).max(75)).optional(),
  // The photo beside a section's words on the other side from the design (26 Dec 2026).
  photoSide: z.record(sectionId, z.enum(["other"])).optional(),
  titleColor: z.record(sectionId, z.string().regex(/^#[0-9a-f]{6}$/i)).optional(),
  labelSize: z.record(sectionId, z.number().int().min(10).max(160)).optional(),
  labelColor: z.record(sectionId, z.string().regex(/^#[0-9a-f]{6}$/i)).optional(),
});

// Utopia Homes' wording the owner or Lucy can change. Facts code reads (names, guests, parking, pets,
// prices, photos of each house) stay in content/*.ts at the repository root.
const stayWording = group({
  shortDescription: text,
  fullDescription: text,
  uniqueFeatures: z.array(text).min(1).max(8),
  designerNote: group({
    headline: text,
    paragraphs: z.array(text).min(1).max(8),
  }),
  accessibility: text,
});

// Pages the owner added in the editor (Ray, 2026-11-27: "Start step 3"). A new page starts as a
// draft: built only in the editing copy until its status is "live". "removed" keeps its address
// taken. Its sections live in layout.json under "page-<slug>".
export const pageSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a page address like our-team").min(2).max(60);
// "moved": addresses it had before the owner changed it; each sends visitors on to the new one.
const ownerPage = group({ slug: pageSlug, title: text, description: text, status: z.enum(["draft", "live", "removed"]), menu: z.enum(["yes", "no"]), moved: z.array(pageSlug).max(10).optional() });

export const contentSchemas = {
  // Lines and photos the owner took off the pages, by their key (editor/hidden.mjs, 2026-12-23).
  "hidden": z.object({ keys: z.array(z.string().regex(/^[\w.-]{3,200}$/)).max(300) }).strict(),
  // One wording smaller or larger, in steps, or bold (editor/hidden.mjs).
  // Where a button or link written in the pages goes, when the owner changed it (editor/links.mjs).
  "links": z.object({ links: z.record(z.string().regex(/^[\w.-]{3,200}$/), z.string().regex(/^(?:https:\/\/[^\s<>"]{3,490}|mailto:[^\s<>"]{3,300}|tel:[+\d\s().-]{3,40}|\/(?!\/)[\w\-./#?=&]{0,300})$/)) }).strict(),
  "text-sizes": z.object({ sizes: z.record(z.string().regex(/^[\w.-]{3,200}$/), z.union([z.literal(-2), z.literal(-1), z.literal(1), z.literal(2), z.string().regex(/^(?:b(?:-?[12])?|(?:b?-?[12]|b)?#[0-9a-f]{6})$/i)])) }).strict(),
  "pages": group({ pages: z.array(ownerPage).max(40) }),
  "layout": z.record(z.string().regex(/^[\w-]+$/), pageLayout),
  // Ordered lists the owner or Lucy can reorder (none on this site yet; the editor reads the file).
  "lists": z.record(z.string().regex(/^[\w-]+$/), z.array(z.string().regex(/^[\w-]+$/))),
  "site": group({
    // The site's colours, set in Stoin's editor (2026-11-27).
    theme: group({ main: z.string().regex(/^#[0-9a-f]{6}$/), accent: z.string().regex(/^#[0-9a-f]{6}$/) }).optional(),
    // The space above and below sections ("there is too much empty space between the sections", refused 6 of 6
    // on 24 Dec 2026), and a banner across the top of every page.
    spacing: z.enum(["standard", "airy", "compact"]),
    openingPhoto: z.enum(["lighter", "standard", "darker", "darkest"]),
    menuWords: z.enum(["capitals", "written"]),
    logoSize: z.enum(["small", "standard", "large"]),
    buttonSize: z.enum(["small", "standard", "large", "largest"]),
    notice: z.enum(["none", "shown"]),
    // The banner's last day, "2027-01-03", or "none"; the day after, the build leaves the banner out.
    noticeUntil: z.string().refine((value) => value === "none" || isDay(value), "a last day looks like 2027-01-03, or none"),
    skipLink: text,
    // Where the synth's box sits (2026-11-26): editable in the editor's Page details tab.
    talkPosition: z.enum(["top-right", "bottom-right"]),
    // How big it is (2026-12-24, an owner's ask). Optional: a site without it has the standard size.
    talkSize: z.enum(["small", "standard", "large"]).optional(),
    talkLabel: text,
    talkStatus: text,
  }),
  "home": group({
    hero: group({
      kicker: text,
      titleLine1: text,
      titleLine2: text,
    }),
    belief: group({
      kicker: text,
      title: text,
    }),
    featured: group({
      eyebrow: text,
      titleLine1: text,
      titleLine2: text,
      allStays: text,
      viewHome: text,
    }),
    gathering: group({
      eyebrow: text,
      titleLine1: text,
      titleLine2: text,
      photo,
      photoAlt: text,
    }),
    owners: group({
      eyebrow: text,
      title: text,
      text: text,
      link: text,
      photo,
      photoAlt: text,
    }),
    design: group({
      eyebrow: text,
      title: text,
      link: text,
      photo,
      photoAlt: text,
    }),
  }),
  // The About pages and the owners' page (2026-12-24): their words were typed into the pages, so an owner
  // couldn't change one of them.
  "about": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text }),
    ray: group({ eyebrow: text, photo, photoAlt: text, businesses: ownRows(text), link: text }),
    meghan: group({ eyebrow: text, photo, photoAlt: text, businesses: ownRows(text), link: text }),
    statement: group({ mark: text, title: text, titleEmphasis: text, text, link: text }),
  }),
  "about-ray": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text }),
    banner: group({ photo, photoAlt: text }),
    statement: group({ mark: text, title: text, titleEmphasis: text, paragraphs: list(text, 2), link: text }),
    profile: group({ context: text, aside: text }),
  }),
  "about-meghan": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text, photo, photoAlt: text }),
    stats: group({ items: ownRows(group({ value: text, label: text })), source: text }),
    callout: group({ text }),
    chapters: list(group({
      years: text, place: text, title: text, paragraphs: z.array(text).min(1).max(4), guestsSaid: text, reviews: text,
      images: z.array(group({ photo, photoAlt: text })).min(1).max(4),
    }), 4),
    today: group({ eyebrow: text, title: text, text }),
    beyond: group({ eyebrow: text, title: text, text, stats: ownRows(group({ value: text, label: text })) }),
    statement: group({ mark: text, title: text, titleEmphasis: text, text, link: text }),
  }),
  // The footer's words and social links. They were typed into the footer, so "change the line in the footer"
  // and "add our Instagram link" went to the Stoin team, 2 of 2 each (2026-12-24).
  "navigation": group({
    // Menu and footer links that aren't pages of this site (lib/menu.ts, 26 Dec 2026). Empty: not used yet.
    other: z.array(group({ label: text, link: z.union([z.literal(""), link]) })).max(12).optional(),
    // The button at the right of the menu, on the Design pages another one (components/SiteHeader.tsx).
    header: group({
      button: text, designButton: text,
      // The menu's names, and the banner's words (shown when site.json "notice" says so). "Rename Owners in
      // the menu" and "put a banner at the top" failed 2 of 2 each on the live editor (25 Dec 2026).
      links: group({ stays: text, destinations: text, owners: text, design: text, about: text }),
      notice: text,
    }),
    footer: group({
      eyebrow: text, titleLine1: text, titleLine2: text, brandLine1: text, brandLine2: text, phone: phoneNumber, phoneNote: text, copyright: text, socialAriaLabel: text,
      links: group({ stays: text, destinations: text, owners: text, design: text, membership: text, contact: text, faq: text }),
      social: group({ x: socialLink, facebook: socialLink, instagram: socialLink, linkedin: socialLink, youtube: socialLink, tiktok: socialLink }),
    }),
  }),
  // Each page's title in the browser tab and in Google, and the line under it there. They were typed into
  // the pages, so "change the title that shows in Google" went to the Stoin team, 2 of 2 (2026-12-24).
  "search-results": group({
    "home": group({ title: text }),
    "stays": group({ title: text, description: text }),
    "destinations": group({ title: text, description: text }),
    "about": group({ title: text, description: text }),
    "about-ray": group({ title: text, description: text }),
    "about-meghan": group({ title: text, description: text }),
    "contact": group({ title: text, description: text }),
    "design": group({ title: text, description: text }),
    "design-quote": group({ title: text, description: text }),
    "faq": group({ title: text, description: text }),
    "list-your-home": group({ title: text, description: text }),
    "membership": group({ title: text, description: text }),
    "privacy": group({ title: text, description: text }),
    "terms": group({ title: text, description: text }),
  }),
  // The FAQ page's questions that aren't written from the homes' records (content/faqs.ts).
  "faq": group({ stays: questions, owners: questions, design: questions, more: questions }),
  "contact": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text }),
    phone: group({ before: text, phone: phoneNumber, after: text, link: text }),
  }),
  "membership": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text }),
    idea: group({ eyebrow: text, title: text, text, note: text }),
  }),
  "list-your-home": group({
    hero: group({ eyebrow: text, intro: text, titleLine1: text, titleLine2: text, button: text, photo, photoAlt: text }),
    management: group({ title: text, designBefore: text, designLink: text, designAfter: text, callBefore: text, callLink: text, callAfter: text }),
    proof: group({ eyebrow: text, titleLine1: text, titleLine2: text, text, facts: ownRows(group({ title: text, text })) }),
    collection: group({ eyebrow: text, titleLine1: text, titleLine2: text }),
    model: group({ photo, photoAlt: text, eyebrow: text, titleLine1: text, titleLine2: text, points: ownRows(group({ title: text, text })) }),
    difference: group({ photo, photoAlt: text, insetPhoto: photo, insetPhotoAlt: text, beats: list(group({ eyebrow: text, title: text, text }), 2) }),
    journey: group({ eyebrow: text, titleLine1: text, titleLine2: text, points: ownRows(group({ title: text, text })) }),
    questions: group({ eyebrow: text, title: text }),
  }),
  "house-page": group({
    story: group({
      eyebrow: text,
      titleLine1: text,
      titleLine2: text,
    }),
    features: group({
      eyebrow: text,
    }),
    amenities: group({
      eyebrow: text,
      titleLine1: text,
      titleLine2: text,
    }),
    notes: group({
      eyebrow: text,
    }),
    book: group({
      eyebrow: text,
      text: text,
    }),
  }),
  // Each house's own wording, joined with its facts in content/properties.ts.
  "stays": group({
    "buttercup-beauty": stayWording,
    "central-ave-socialization": stayWording,
    "the-shamrock": stayWording,
  }),
};

export type ContentFile = keyof typeof contentSchemas;
