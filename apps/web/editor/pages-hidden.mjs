import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

// A page the site came with, hidden from visitors until the owner shows it again (2026-12-25).
//
// Why: "Hide the Design page for now" got its menu link removed at best (replay, 1 of 2) or was passed to
// the Stoin team; the page and every other link to it stayed. A page the owner added has its own "draft".
// lists.json "pages-hidden" holds the hidden pages' ids and starts empty: with none, the build never
// loads this and is exactly as it was. The page's files stay in the repository.
// Done on the finished site, so it covers links in every template and in parts React draws again in the
// browser: those come back after a tag is cut from the HTML, so a style hides them instead.
// Dropped: an "if" around each link in each template.

/** The pages that can be hidden. Not the home page, the homes, Contact, Privacy or Terms: a site needs them. */
export const hideable = [
  { id: "design", path: "/design", title: "Design (and its Quote Studio)" },
  { id: "owners", path: "/list-your-home", title: "Owners (List your home)" },
  { id: "membership", path: "/membership", title: "Membership" },
  { id: "about", path: "/about", title: "About (with Ray's and Meghan's pages)" },
  { id: "about-ray", path: "/about/ray", title: "About Ray" },
  { id: "about-meghan", path: "/about/meghan", title: "About Meghan" },
  { id: "faq", path: "/faq", title: "Frequently asked questions" },
];

const listsPath = fileURLToPath(new URL("../src/site-content/lists.json", import.meta.url));

/** The addresses hidden now. */
export function hiddenPages(path = listsPath) {
  const ids = JSON.parse(readFileSync(path, "utf8"))["pages-hidden"] ?? [];
  return hideable.filter((page) => ids.includes(page.id)).map((page) => page.path);
}

/** What the editor's manifest says about the list. */
export const hiddenPagesMeta = () =>
  JSON.stringify({ list: "pages-hidden", label: "Pages hidden from visitors: a page put in this list is hidden, taken out it shows again", min: 0, max: hideable.length, choices: hideable.map(({ id, title, path }) => ({ id, title, href: path })) });

/** Whether an address is a hidden page or a page under it. */
export const isHidden = (address, paths) => {
  const path = address.replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0].replace(/\/$/, "");
  return paths.some((hidden) => path === hidden || path.startsWith(`${hidden}/`));
};

/** One page's HTML: a link inside a sentence becomes plain words; the style hides every other one. */
export function withoutLinks(html, paths) {
  const next = html.replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<\/p>/g, (paragraph) => {
    const around = paragraph.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, "").replace(/<[^>]+>/g, "").trim();
    if (!/\w/.test(around)) return paragraph;
    return paragraph.replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (link, address, words) => (isHidden(address, paths) ? words : link));
  });
  return next.replace("</head>", '<link rel="stylesheet" href="/stoin-pages.css"></head>');
}

/** Hides every link to the pages, and a list row that held nothing else. */
export const linkCss = (paths) => {
  const links = paths.flatMap((path) => [`a[href="${path}"]`, `a[href^="${path}/"]`, `a[href^="${path}?"]`, `a[href^="${path}#"]`]);
  return `${links.join(",")}{display:none!important}\nli:has(>:is(${links.join(",")}):only-child){display:none!important}\n`;
};

async function filesIn(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(path)));
    else files.push(path);
  }
  return files;
}

/** Takes the hidden pages out of the finished site. */
export async function hidePages(dist, paths = hiddenPages()) {
  if (!paths.length) return;
  for (const path of paths) {
    await rm(join(dist, path), { recursive: true, force: true });
    await rm(join(dist, `${path}.html`), { force: true });
  }
  await writeFile(join(dist, "stoin-pages.css"), linkCss(paths));
  for (const file of await filesIn(dist)) {
    if (extname(file) === ".html") await writeFile(file, withoutLinks(await readFile(file, "utf8"), paths));
  }
  const edit = async (name, change) => {
    const text = await readFile(join(dist, name), "utf8").catch(() => null);
    if (text !== null) await writeFile(join(dist, name), change(text));
  };
  await edit("sitemap.xml", (text) => text.replace(/<url>\s*<loc>([^<]*)<\/loc>[\s\S]*?<\/url>\s*/g, (entry, address) => (isHidden(address, paths) ? "" : entry)));
  await edit("llms.txt", (text) => text.split("\n").filter((line) => ![...line.matchAll(/\]\(([^)]+)\)/g)].some(([, address]) => isHidden(address, paths))).join("\n"));
}

export function stoinPagesHidden() {
  return {
    name: "stoin-pages-hidden",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        await hidePages(fileURLToPath(dir));
        logger.info(`Hidden from visitors: ${hiddenPages().join(", ")}`);
      },
    },
  };
}
