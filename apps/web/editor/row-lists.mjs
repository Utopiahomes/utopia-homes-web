// Lists of rows written in this site's code (24 Dec 2026), that an owner can add to, take rows out
// of and reorder. One entry per list; the machinery is rows.mjs.
// - file, path: where the rows are in src/site-content
// - label: what an owner would call the list
// - max: the most the design shows
// - names: the fields that name a row
// - sample: a new row before its words are written
export const rowLists = {
  "facts-proof": { file: "list-your-home", path: ["proof", "facts"], label: "Owner experience facts", max: 6, names: ["title", "text"], sample: { title: "New fact", text: "what it says" } },
  "points-model": { file: "list-your-home", path: ["model", "points"], label: "What we do for owners", max: 8, names: ["title"], sample: { title: "A new point", text: "A sentence about it." } },
  "points-journey": { file: "list-your-home", path: ["journey", "points"], label: "The steps to get started", max: 6, names: ["title"], sample: { title: "A new step", text: "A sentence about it." } },
  "businesses-ray": { file: "about", path: ["ray", "businesses"], label: "What Ray does", max: 6, sample: "Something new" },
  "businesses-meghan": { file: "about", path: ["meghan", "businesses"], label: "What Meghan does", max: 6, sample: "Something new" },
  "faq-stays": { file: "faq", path: ["stays"], label: "Questions about stays and booking", max: 20, names: ["question"], sample: { question: "A new question?", answer: "Its answer." } },
  "faq-owners": { file: "faq", path: ["owners"], label: "Questions from owners", max: 20, names: ["question"], sample: { question: "A new question?", answer: "Its answer." } },
  "faq-design": { file: "faq", path: ["design"], label: "Questions about design", max: 20, names: ["question"], sample: { question: "A new question?", answer: "Its answer." } },
  "faq-more": { file: "faq", path: ["more"], label: "Questions about membership and contact", max: 20, names: ["question"], sample: { question: "A new question?", answer: "Its answer." } },
  "items-stats": { file: "about-meghan", path: ["stats", "items"], label: "Meghan’s hosting in numbers", max: 8, names: ["value", "label"], sample: { value: "0", label: "A new number" } },
  "stats-beyond": { file: "about-meghan", path: ["beyond", "stats"], label: "Beyond hosting numbers", max: 4, names: ["value", "label"], sample: { value: "0", label: "A new number" } },
};
