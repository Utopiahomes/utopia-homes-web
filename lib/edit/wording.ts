import home from "../../apps/web/src/site-content/home.json" with { type: "json" };
import housePage from "../../apps/web/src/site-content/house-page.json" with { type: "json" };
import hiddenFile from "../../apps/web/src/site-content/hidden.json" with { type: "json" };
import sizesFile from "../../apps/web/src/site-content/text-sizes.json" with { type: "json" };
import stays from "../../apps/web/src/site-content/stays.json" with { type: "json" };
import { markContent } from "./markers.js";
import { hasMarks } from "../../apps/web/editor/marks.mjs";

// Ray, 2026-11-23: "Upgrade the site to be editable". Page wording the owner can change lives in
// content/site-content/*.json, the files the Stoin owner editor (app.stoin.ai/owner) publishes to
// through scripts/apply-site-edits.mjs. Facts code reads (names, guests, parking, pets, prices)
// stay in content/*.ts. The edit copy (utopia-homes-edit, SITE_EDIT_MODE=1) marks every string so
// the owner can click it; the public site never does.

export const editMode = process.env.SITE_EDIT_MODE === "1" || process.env.PUBLIC_EDIT_MODE === "1";

/** Every wording file, by the name its keys start with, and the pages that show it. */
export const wordingFiles = {
  home: { data: home, file: "content/site-content/home.json" },
  "house-page": { data: housePage, file: "content/site-content/house-page.json" },
  stays: { data: stays, file: "content/site-content/stays.json" },
} as const;

const hidden: string[] = hiddenFile.keys;
const sizes: Record<string, number | string> = sizesFile.sizes;
// What the owner took off the pages or resized (Stoin decision D16, 2026-12-23) is marked in the public
// build too, so apps/web/editor/hidden.mjs can cut it out of the finished pages. Most of this site's
// wording comes through here, not lib/content.ts, so without it 33 of 59 lines stayed on the page.
// Only in that build (astro.config.mjs sets the name): the API functions and the browser read these
// files too, and nothing would take the marks out again there.
const tagged = new Set([...hidden, ...Object.keys(sizes)]);
// A line the owner broke in two, or with bold or a link in it, is marked as well (markContent).
const all = JSON.stringify([home, housePage, stays]);
const broken = all.includes("\\n") || hasMarks(all);
const publicMarks = !editMode && (tagged.size > 0 || broken) && typeof window === "undefined" && process.env.STOIN_HIDDEN_BUILD === "1";

const marked = <T,>(name: string, data: T): T => (editMode ? markContent(name, data) : publicMarks ? markContent(name, data, tagged) : data);

/** For a part React draws again in the browser: cutting its HTML isn't enough, so it leaves the line
 * out itself. In the editing copy everything is drawn, and the editor fades what is off. */
export const isOff = (key: string) => !editMode && hidden.includes(key);
/** The class of a resized or bold line (hidden.mjs writes its CSS, and has the same rule), or undefined. */
export const sizeClassOf = (key: string) => {
  const look = editMode ? 0 : (sizes[key] ?? 0);
  const step = typeof look === "string" ? Number(look.slice(1)) || 0 : look;
  return [step ? `stoin-size-${step < 0 ? "down" : "up"}${Math.abs(step)}` : "", typeof look === "string" ? "stoin-size-bold" : ""].filter(Boolean).join(" ") || undefined;
};

export const wording = {
  home: marked("home", home),
  housePage: marked("house-page", housePage),
  stays: marked("stays", stays) as Record<string, StayWording>,
};

export type StayWording = {
  shortDescription: string;
  fullDescription: string;
  uniqueFeatures: string[];
  designerNote: { headline: string; paragraphs: string[] };
  accessibility: string;
};
