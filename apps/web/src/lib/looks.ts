import { content } from "./content";

// How a section's words line up, their colours and the size of its small label, set in Stoin's editor
// (layout.json). This build took these settings since December so that a Publish never failed on one, and
// nothing drew them: "center the text in the second section" was saved, said to be done, and changed nothing
// (26 Dec 2026). "looks" tells the editor which ones show here. Not here yet: "column".
export const looks = ["align", "background", "headingColor", "wordsColor", "titleColor", "labelColor", "labelSize"] as const;

// The photo's share of the row shows only where a photo sits beside words, so each section says it for itself
// ("make this photo bigger" was saved on any section and drawn on none). styles/looks.css has the same rows.
// Not the guides' highlights: their photos start at 62% of the row, and the synth counts from half, so
// "bigger" could come out smaller.
const photoRow = /class="(?:owner-value|home-pathway-image)[" ]/;
export const ownLooks = (markup: string) => [...(photoRow.test(markup) ? ["photoWidth"] : []), ...(slides(markup) ? ["slider"] : [])];
// A list whose cards can take turns in a slider (28 Dec 2026: "have those three sections be one slider, which would
// include the text"): the template marks it, and lib/slider.ts moves the cards themselves, words and links and all.
const slides = (markup: string) => /<[a-z]+\b[^>]*\sdata-slides\b/.test(markup);
/** Sections with no background to change: a photo covers them, or they are several bands and only the first would change. */
export const underPhoto = (markup: string) =>
  /\b(?:home-beach-opening|home-gathering|parallax-media|property-hero|contact-phone|immersive-story|wildwood-season|film)\b/.test(markup.replace(/<(style|script)\b[\s\S]*?<\/\1>/g, "").match(/\bclass="([^"]*)"/)?.[1] ?? "");
/** The side that photo is on as designed: the editor can then put it on the other one ("photoSide"). */
export const photoSideOf = (markup: string) => /class="(?:owner-value|home-pathway-image)[" ]/.test(markup) ? "left" : "";

const attribute = { align: "data-align", background: "data-background", headingColor: "data-heading-color", wordsColor: "data-words-color", titleColor: "data-title-color", labelColor: "data-label-color", labelSize: "data-label-size", photoWidth: "data-photo-width", photoSide: "data-photo-side", slider: "data-slider-look" } as const;

/** The attributes a section's root carries for the looks it has; styles/looks.css and applyLooks draw them. */
export function looksOf(page: string, section: string): Record<string, string> {
  const saved = content.layout[page] as unknown as Record<string, Record<string, string | number> | undefined> | undefined;
  const found: Record<string, string> = {};
  for (const look of [...looks, "photoWidth", "photoSide", "slider"] as const) {
    const value = saved?.[look]?.[section];
    if (value !== undefined) found[attribute[look]] = String(value);
  }
  return found;
}

export const asText = (attributes: Record<string, string>) => Object.entries(attributes).map(([name, value]) => ` ${name}="${value}"`).join("");
