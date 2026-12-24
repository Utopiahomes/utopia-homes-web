import { readFile, readdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// A section written on one page, shown on another as itself (2026-12-23).
//
// Why: a site owner asked to put a designed section of one page on another. Stoin's synth could only
// write it again in a plain section type, and it came out as an icon grid, a checklist or plain text.
// A section's markup lives in its own page's file, so here that page lends it: Sections.astro writes
// the section between two comments on its own page and an empty <stoin-placed> on the other, and this
// step, on the finished pages, puts it there. Its words and photos keep their keys: one copy to edit.
// Dropped: moving every section's markup into a shared component, which each hand-built site would
// need done by hand. With nothing placed the build never loads this and is exactly as it was.

const layoutPath = fileURLToPath(new URL("../src/site-content/layout.json", import.meta.url));

/** The sections shown on another page, as "page/section". */
export function placedSections(path = layoutPath) {
  const pages = Object.values(JSON.parse(readFileSync(path, "utf8")));
  const blocks = pages.flatMap((page) => Object.values(page?.added ?? {}));
  return [...new Set(blocks.filter((block) => block.type === "placed").map((block) => `${block.page}/${block.section}`))];
}

const lent = /<!--stoin-lend ([\w-]+\/[\w-]+)-->([\s\S]*?)<!--\/stoin-lend-->/g;
const spot = /<stoin-placed data-stoin-placed="([^"]+)"([^>]*)><\/stoin-placed>/g;
const policy = /(http-equiv="content-security-policy" content=")([^"]*)(")/i;
const sheets = (html) => [...html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map(([tag]) => tag);
const href = (tag) => tag.match(/\bhref="([^"]*)"/)?.[1];
const styles = (html) => [...(html.split("</head>")[0].matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/g))].map(([tag]) => tag);

/** The other page's security policy also allows the scripts and styles that came with the section. */
function allow(html, from) {
  const theirs = from.match(policy)?.[2] ?? "";
  return html.replace(policy, (_, before, own, after) => {
    const next = own.split(";").map((part) => {
      const name = part.trim().split(/\s+/)[0];
      if (name !== "script-src" && name !== "style-src") return part;
      const more = theirs.split(";").find((other) => other.trim().split(/\s+/)[0] === name)?.trim().split(/\s+/).slice(1) ?? [];
      const missing = more.filter((source) => source.startsWith("'sha") && !part.includes(source));
      return missing.length ? `${part} ${missing.join(" ")}` : part;
    });
    return `${before}${next.join(";")}${after}`;
  });
}

/** Every page with its placed sections in it. `pages` maps a file's name to its HTML. */
export function placeSections(pages) {
  const lends = new Map();
  for (const [name, html] of pages) for (const [, id, markup] of html.matchAll(lent)) if (!lends.has(id)) lends.set(id, { name, markup });
  const missing = new Set();
  const done = new Map();
  for (const [name, original] of pages) {
    const from = new Set();
    let html = original.replace(lent, "").replace(spot, (_, id, attributes) => {
      const lend = lends.get(id);
      if (!lend) {
        missing.add(id);
        return "";
      }
      from.add(lend.name);
      // The editing copy's bridge knows a section already placed by this name, and leaves it be.
      const name = attributes.includes("data-stoin-section") ? ` data-stoin-placed="${id}"` : "";
      return lend.markup.replace(/^(\s*<[a-zA-Z][\w-]*)/, (tag) => `${tag}${name}${attributes}`);
    });
    for (const source of from) {
      const theirs = pages.get(source);
      const own = new Set(sheets(html).map(href));
      const more = [...sheets(theirs).filter((tag) => !own.has(href(tag))), ...styles(theirs).filter((tag) => !html.includes(tag))];
      if (more.length) html = html.replace("</head>", () => `${more.join("")}</head>`);
      html = allow(html, theirs);
    }
    if (html !== original) done.set(name, html);
  }
  return { pages: done, missing };
}

async function filesIn(directory) {
  const found = await Promise.all((await readdir(directory, { withFileTypes: true })).map((entry) => (entry.isDirectory() ? filesIn(join(directory, entry.name)) : [join(directory, entry.name)])));
  return found.flat();
}

export function stoinPlaced() {
  return {
    name: "stoin-placed",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const files = (await filesIn(dist)).filter((file) => file.endsWith(".html"));
        const pages = new Map(await Promise.all(files.map(async (file) => [relative(dist, file).split(sep).join("/"), await readFile(file, "utf8")])));
        const { pages: done, missing } = placeSections(pages);
        await Promise.all([...done].map(([name, html]) => writeFile(join(dist, name), html)));
        logger.info(`${placedSections().length} section(s) shown on another page.`);
        if (missing.size) logger.warn(`Written on no page, so left out: ${[...missing].join(", ")}`);
      },
    },
  };
}
