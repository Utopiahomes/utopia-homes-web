import type { z } from "astro/zod";
import { markContent } from "../../editor/markers.mjs";
import { hasMarks } from "../../editor/marks.mjs";
import { countRows, withSpareRows } from "../../editor/rows.mjs";
import { readSpot } from "../../editor/spot-line.mjs";
import { contentSchemas, type ContentFile } from "./content-schema";

// Loads every wording file in src/site-content and stops the build with a plain message when one is wrong.

const folder = "src/site-content";
const jsonFiles = import.meta.glob<string>("../site-content/*.json", { query: "?raw", import: "default", eager: true });

function fail(file: string, problem: string): never {
  throw new Error(`Content file ${folder}/${file} cannot be used.\n${problem}`);
}

for (const path of Object.keys(jsonFiles)) {
  const name = path.split("/").pop()!.replace(/\.json$/, "");
  if (!(name in contentSchemas)) fail(`${name}.json`, "This file name is not recognized. Use one of the files listed in the README.");
}

const hidden: string[] = JSON.parse(jsonFiles["../site-content/hidden.json"] ?? '{"keys":[]}').keys ?? [];
const sized: string[] = Object.keys(JSON.parse(jsonFiles["../site-content/text-sizes.json"] ?? '{"sizes":{}}').sizes ?? {});
// Buttons and links the owner sent somewhere else (editor/links.mjs), by their words' key.
const moved: string[] = Object.keys(JSON.parse(jsonFiles["../site-content/links.json"] ?? '{"links":{}}').links ?? {});
// What the owner's added parts were painted beside (editor/spots.mjs).
const beside: string[] = Object.values((JSON.parse(jsonFiles["../site-content/layout.json"] ?? "{}") ?? {}) as Record<string, { added?: Record<string, { spot?: string }> } | null>)
  .flatMap((page) => Object.values(page?.added ?? {}).flatMap((block) => readSpot(block.spot)?.key ?? []));
const tagged = [...hidden, ...sized, ...moved, ...beside];

/** How many rows each list in editor/row-lists.mjs really has; the edit copy's spare rows come after. */
export const rowCounts: Record<string, number> = {};

function load<Name extends ContentFile>(name: Name): z.infer<(typeof contentSchemas)[Name]> {
  const file = `${name}.json`;
  const raw = jsonFiles[`../site-content/${file}`];
  if (raw === undefined) fail(file, "The file is missing.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    fail(file, `It is not valid JSON: ${(error as Error).message}`);
  }

  const result = contentSchemas[name].safeParse(parsed);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".") || "(whole file)"}: ${issue.message}`);
    fail(file, `Keep every key and change only the wording:\n${problems.join("\n")}`);
  }
  // The edit build tags wording so the owner can click it.
  const editable = import.meta.env.PUBLIC_EDIT_MODE === "1" && name !== "layout" && name !== "lists" && name !== "hidden" && name !== "text-sizes" && name !== "links";
  // The public build tags only what the owner took off or resized; editor/hidden.mjs does the rest.
  const off = import.meta.env.PUBLIC_EDIT_MODE !== "1" && (tagged.some((key) => key.startsWith(`${name}.`)) || (name !== "layout" && raw.includes("\\n")) || hasMarks(raw));
  Object.assign(rowCounts, countRows(name, result.data));
  return (editable ? markContent(name, withSpareRows(name, result.data)) : off ? markContent(name, result.data, new Set(tagged)) : result.data) as z.infer<(typeof contentSchemas)[Name]>;
}

// Checked like the rest; a site without the file has nothing off.
if ("../site-content/hidden.json" in jsonFiles) load("hidden");
if ("../site-content/text-sizes.json" in jsonFiles) load("text-sizes");
if ("../site-content/links.json" in jsonFiles) load("links");

export const content = {
  site: load("site"),
  layout: load("layout"),
  pages: load("pages"),
  lists: load("lists"),
  home: load("home"),
  about: load("about"),
  aboutRay: load("about-ray"),
  aboutMeghan: load("about-meghan"),
  faq: load("faq"),
  contact: load("contact"),
  "search-results": load("search-results"),
  navigation: load("navigation"),
  membership: load("membership"),
  listYourHome: load("list-your-home"),
  housePage: load("house-page"),
  stays: load("stays"),
};
