import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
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
//
// Deleted pages (Ray, 2026-12-30: "we need to be able to delete pages. That doesn't seem to be an option
// today"; Summer campaign couldn't even be hidden). lists.json "pages-deleted" says which, and where each old
// address goes, as an outline: "to-stays", then the pages that forward to /stays ("to-" is the home page). Only
// the page itself goes, not the ones under it. Its files stay, so it can be brought back after it is published,
// and the forward goes with it: a small page at the old address, not a line in vercel.json, which would stay.

/** The pages that can be hidden. Not the home page, the homes, Contact, Privacy or Terms: a site needs them. */
export const hideable = [
  { id: "design", path: "/design", title: "Design (and its Quote Studio)" },
  { id: "owners", path: "/list-your-home", title: "Owners (List your home)" },
  { id: "membership", path: "/membership", title: "Membership" },
  { id: "about", path: "/about", title: "About (with Ray's and Meghan's pages)" },
  { id: "about-ray", path: "/about/ray", title: "About Ray" },
  { id: "about-meghan", path: "/about/meghan", title: "About Meghan" },
  { id: "faq", path: "/faq", title: "Frequently asked questions" },
  { id: "quote-studio", path: "/design/quote", title: "Quote Studio" },
  { id: "summer-campaign", path: "/campaigns/summer-together", title: "Summer campaign" },
  { id: "all-destinations", path: "/destinations", title: "Destinations (with the Wildwoods and Cape May page)" },
  { id: "dog-friendly", path: "/stays/dog-friendly-vacation-rentals", title: "Dog-friendly rentals guide" },
  { id: "family-reunions", path: "/stays/family-reunion-vacation-rentals", title: "Family reunions guide" },
  { id: "large-groups", path: "/stays/large-group-vacation-rentals", title: "Large groups guide" },
  { id: "private-pools", path: "/stays/private-pool-vacation-rentals", title: "Private pools guide" },
  { id: "north-wildwood", path: "/stays/north-wildwood-vacation-rentals", title: "North Wildwood guide" },
  { id: "wildwood-crest", path: "/stays/wildwood-crest-vacation-rentals", title: "Wildwood Crest guide" },
  { id: "wildwood", path: "/stays/wildwood-vacation-rentals", title: "Wildwood guide" },
];

const listsPath = fileURLToPath(new URL("../src/site-content/lists.json", import.meta.url));

/** The addresses hidden now. */
export function hiddenPages(path = listsPath) {
  return hiddenIn(JSON.parse(readFileSync(path, "utf8")));
}
const hiddenIn = (lists) => {
  const ids = lists["pages-hidden"] ?? [];
  return hideable.filter((page) => ids.includes(page.id)).map((page) => page.path);
};

/** A page's id in the lists that can name any page: /about/ray is "about--ray". */
export const pageId = (path) => path.slice(1).replace(/\//g, "--");
const pathOf = (id) => `/${id.replace(/--/g, "/")}`;

/** The deleted pages, each with where its address goes now: past any page deleted too, and never a hidden one. */
export function deletedPages(path = listsPath) {
  return deletedIn(JSON.parse(readFileSync(path, "utf8")));
}
/** The same from lists already read: a page's template runs from another folder in the build, where the file isn't. */
export function deletedIn(lists) {
  const goes = new Map();
  let to = "/";
  for (const id of lists["pages-deleted"] ?? []) {
    if (id.startsWith("to-")) to = pathOf(id.slice(3));
    else goes.set(pathOf(id), to);
  }
  const hidden = hiddenIn(lists);
  return new Map([...goes].map(([page, first]) => {
    let end = first;
    for (let step = 0; goes.has(end) && step <= goes.size; step += 1) end = goes.get(end);
    return [page, goes.has(end) || isHidden(end, hidden) ? "/" : end];
  }));
}

/** What the editor's manifest says about the list. */
export const hiddenPagesMeta = () =>
  JSON.stringify({ list: "pages-hidden", label: "Pages hidden from visitors: a page put in this list is hidden, taken out it shows again", min: 0, max: hideable.length, choices: hideable.map(({ id, title, path }) => ({ id, title, href: path })) });

/** Whether an address is a hidden page or a page under it, or one of the pages gone on their own. */
export const isHidden = (address, paths, gone = []) => {
  const path = address.replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0].replace(/\/$/, "");
  return gone.includes(path) || paths.some((hidden) => path === hidden || path.startsWith(`${hidden}/`));
};

/** One page's HTML: a link inside a sentence becomes plain words; the style hides every other one. */
export function withoutLinks(html, paths, gone = []) {
  const next = html.replace(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<\/p>/g, (paragraph) => {
    const around = paragraph.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, "").replace(/<[^>]+>/g, "").trim();
    if (!/\w/.test(around)) return paragraph;
    return paragraph.replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (link, address, words) => (isHidden(address, paths, gone) ? words : link));
  });
  return next.replace("</head>", '<link rel="stylesheet" href="/stoin-pages.css"></head>');
}

/** Hides every link to the pages, and a list row that held nothing else. */
export const linkCss = (paths, gone = []) => {
  const links = [...paths.map((path) => `a[href^="${path}/"]`), ...[...paths, ...gone].flatMap((path) => [`a[href="${path}"]`, `a[href^="${path}?"]`, `a[href^="${path}#"]`])];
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

/** The page left at a deleted page's address: it sends visitors and search engines on. */
export const forwardPage = (to) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>This page has moved</title><meta http-equiv="refresh" content="0;url=${to}"></head><body><p><a href="${to}">This page has moved.</a></p></body></html>`;

/** Takes the hidden and the deleted pages out of the finished site. */
export async function hidePages(dist, paths = hiddenPages(), deleted = deletedPages()) {
  const gone = [...deleted.keys()];
  if (!paths.length && !gone.length) return;
  for (const path of paths) {
    await rm(join(dist, path), { recursive: true, force: true });
    await rm(join(dist, `${path}.html`), { force: true });
  }
  for (const path of gone) await rm(join(dist, `${path}.html`), { force: true });
  await writeFile(join(dist, "stoin-pages.css"), linkCss(paths, gone));
  for (const file of await filesIn(dist)) {
    if (extname(file) === ".html") await writeFile(file, withoutLinks(await readFile(file, "utf8"), paths, gone));
  }
  for (const [path, to] of deleted) {
    const file = join(dist, path, "index.html");
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, forwardPage(to));
  }
  const edit = async (name, change) => {
    const text = await readFile(join(dist, name), "utf8").catch(() => null);
    if (text !== null) await writeFile(join(dist, name), change(text));
  };
  await edit("sitemap.xml", (text) => text.replace(/<url>\s*<loc>([^<]*)<\/loc>[\s\S]*?<\/url>\s*/g, (entry, address) => (isHidden(address, paths, gone) ? "" : entry)));
  await edit("llms.txt", (text) => text.split("\n").filter((line) => ![...line.matchAll(/\]\(([^)]+)\)/g)].some(([, address]) => isHidden(address, paths, gone))).join("\n"));
}

export function stoinPagesHidden() {
  return {
    name: "stoin-pages-hidden",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        await hidePages(fileURLToPath(dir));
        logger.info(`Hidden from visitors: ${hiddenPages().join(", ") || "none"}. Deleted: ${[...deletedPages()].map(([page, to]) => `${page} (to ${to})`).join(", ") || "none"}`);
      },
    },
  };
}
