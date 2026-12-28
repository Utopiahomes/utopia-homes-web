import { readFile, readdir, writeFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { movedLinks, pointTag } from "./links.mjs";
import { hasMarkers, splitMarked, stripMarkers } from "./markers.mjs";
import { hasMarks, marksHtml, plainWords } from "./marks.mjs";
import { putInPlace, spotKeys } from "./spots.mjs";
import { sha256 } from "./transform-html.mjs";

// Taking any line or photo off a page, and putting it back (decision D16, 2026-12-23).
//
// Why: a site owner asked for thirteen days to take lines, a chart and photos off their pages. Blank
// wording is refused (templates always draw the line, so it would leave an empty heading or a broken
// picture), so every ask went to the Stoin team. Here the content keeps its wording and
// site-content/hidden.json lists the keys not to draw. It is done once, on the finished HTML, so it
// works in every template, hand-built ones too. Dropped: an "if" around each line in each template.
//
// The public build marks only the hidden values (lib/content.ts), then cuts each one out of the page
// with whatever held nothing else. Titles for search engines and alt texts keep their wording. With
// nothing hidden the public build is left exactly as it was.

export const hiddenFile = "apps/web/src/site-content/hidden.json";
const hiddenPath = fileURLToPath(new URL("../src/site-content/hidden.json", import.meta.url));

/** The keys taken off the pages. A site without the file has none. */
export function hiddenKeys(path = hiddenPath) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return JSON.parse(text).keys;
}

// One piece of wording smaller or larger (2026-12-23: the same owner asked "make this font smaller" and
// no section setting reaches one line). site-content/text-sizes.json holds {"sizes": {key: step}}, two
// steps down to two up; the size is relative, so it follows the site's own type on every screen.
export const sizesFile = "apps/web/src/site-content/text-sizes.json";
const sizesPath = fileURLToPath(new URL("../src/site-content/text-sizes.json", import.meta.url));
const sizeCss = { "-2": ".7em", "-1": ".84em", 1: "1.2em", 2: "1.45em" };
// Bold is in the same file (2026-12-24: asked for bold, the editor typed ** into the line, which the page
// showed as typed): "b", or "b" and the size step after it ("b1"). "bolder", so a heading that is
// already bold never gets lighter.
export const sizeClass = (look) => {
  const step = typeof look === "string" ? Number(look.slice(1)) || 0 : look;
  return [step ? `stoin-size-${step < 0 ? "down" : "up"}${Math.abs(step)}` : "", typeof look === "string" ? "stoin-size-bold" : ""].filter(Boolean).join(" ");
};
export const sizesCss = [...Object.entries(sizeCss).map(([step, size]) => `.${sizeClass(Number(step))}{font-size:${size}}`), ".stoin-size-bold{font-weight:bolder}"].join("\n");

/** Whether any wording has a line break, bold or a link: lib/content.ts marks it, so this step must take the marks out. */
export function brokenLines(folder = fileURLToPath(new URL("../src/site-content/", import.meta.url))) {
  return readdirSync(folder).some((name) => {
    if (!name.endsWith(".json")) return false;
    const text = readFileSync(join(folder, name), "utf8");
    return hasMarks(text) || (name !== "layout.json" && text.includes("\\n"));
  });
}

export function textSizes(path = sizesPath) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
  return JSON.parse(text).sizes;
}

const voidElements = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const rawElements = new Set(["script", "style", "title", "textarea"]);
// Never taken out, however empty: the page's own frame, a whole section (its picture may be a CSS
// background, and it has its own way off), and cells that hold a table's shape.
const kept = new Set(["section", "html", "head", "body", "main", "header", "footer", "nav", "form", "td", "th", "template"]);
// A line's own element: with no words left it goes, even when an icon is still in it.
const lineElements = new Set(["a", "button", "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "dt", "dd", "blockquote", "figcaption", "label", "span", "strong", "em", "small"]);
const media = new Set(["img", "video", "iframe", "picture", "svg", "canvas", "input", "select", "textarea", "object", "audio"]);

function parse(html) {
  const root = { name: "#root", open: "", close: "", children: [], parent: null };
  let at = root;
  let cursor = 0;
  const add = (node) => at.children.push({ ...node, parent: at });
  while (cursor < html.length) {
    const open = html.indexOf("<", cursor);
    if (open === -1) {
      add({ text: html.slice(cursor) });
      break;
    }
    if (open > cursor) add({ text: html.slice(cursor, open) });
    if (html.startsWith("<!--", open)) {
      const close = html.indexOf("-->", open);
      cursor = close === -1 ? html.length : close + 3;
      add({ comment: html.slice(open, cursor) });
      continue;
    }
    const tag = html.slice(open).match(/^<\/?[a-zA-Z!](?:[^"'>]|"[^"]*"|'[^']*')*>/)?.[0];
    if (!tag) {
      add({ text: "<" });
      cursor = open + 1;
      continue;
    }
    cursor = open + tag.length;
    const name = tag.match(/^<\/?([a-zA-Z][^\s/>]*)/)?.[1]?.toLowerCase() ?? "";
    if (tag.startsWith("</")) {
      let match = at;
      while (match && match.name !== name) match = match.parent;
      if (match?.parent) {
        match.close = tag;
        at = match.parent;
      } else add({ comment: tag });
      continue;
    }
    const node = { name, open: tag, close: "", children: [], parent: at };
    at.children.push(node);
    if (!name || voidElements.has(name) || tag.endsWith("/>")) continue;
    if (rawElements.has(name)) {
      const end = html.toLowerCase().indexOf(`</${name}`, cursor);
      const stop = end === -1 ? html.length : end;
      node.raw = html.slice(cursor, stop);
      cursor = stop;
    }
    at = node;
  }
  return root;
}

const wordsIn = (node) => (node.text !== undefined ? node.text : node.name === "script" || node.name === "style" ? "" : (node.children ?? []).map(wordsIn).join(""));
// Separators left between two lines ("·", "|") are not words.
const hasWords = (node) => /[\p{L}\p{N}]/u.test(stripMarkers(wordsIn(node)).replace(/&(?:#?\w+);/g, " "));
// An empty element a script fills (a map, a chart, the synth's box) counts as something shown.
const isMount = (node) => node.children?.length === 0 && !voidElements.has(node.name) && /\s(?:id|data-[\w-]+)\s*=/.test(node.open);
const hasMedia = (node) => media.has(node.name) || isMount(node) || (node.children ?? []).some(hasMedia);
const drop = (node) => {
  node.parent.children = node.parent.children.filter((child) => child !== node);
};

/** Text that can't hold an element (a title, an attribute, data): the marks go, and a line's bold and links with them. */
const plain = (text) => (hasMarkers(text) ? splitMarked(text).parts.map((part) => (part.key ? plainWords(part.text) : part.text)).join("") : text);
const inLink = (node) => Boolean(node) && (node.name === "a" || node.name === "button" || inLink(node.parent));

/** Takes out what held only the thing just removed, from the inside out. */
function dropEmpty(node) {
  while (node.parent && !kept.has(node.name) && !node.raw) {
    if (hasWords(node) || (hasMedia(node) && !lineElements.has(node.name))) return;
    // A link or line around a picture that stays is not empty.
    if (lineElements.has(node.name) && hasPicture(node)) return;
    const { parent } = node;
    drop(node);
    node = parent;
  }
}
const hasPicture = (node) => (media.has(node.name) && node.name !== "svg") || (node.children ?? []).some(hasPicture);

/** One page without the hidden lines and photos. `hashes` maps changed inline scripts' old hashes. */
export function cutHidden(html, keys, sizes = {}, links = {}) {
  if (!hasMarkers(html) && !html.includes("data-stoin-sized") && !html.includes("<stoin-in")) return { html, hashes: new Map(), cut: new Set() };
  const wanted = new Set(keys);
  const hashes = new Map();
  const root = parse(html);
  // What the owner painted beside a line goes there first, while every line still says which one it is.
  const cut = putInPlace(root);
  const emptied = [];
  const walk = (node) => {
    if (node.text !== undefined) {
      if (!hasMarkers(node.text)) return;
      const { parts } = splitMarked(node.text);
      node.text = parts.map((part) => {
        if (part.key && wanted.has(part.key)) {
          cut.add(part.key);
          emptied.push(node.parent);
          return "";
        }
        // A menu option can't hold another element, so it keeps its size.
        if (!part.key) return part.text;
        if (node.parent.name === "option") return plainWords(part.text);
        // Where the owner broke the line (2026-12-24: "break this into two lines" did nothing).
        const text = marksHtml(part.text, !inLink(node.parent)).replace(/\n/g, "<br>");
        if (!sizes[part.key]) return text;
        cut.add(part.key);
        return `<span class="${sizeClass(sizes[part.key])}">${text}</span>`;
      }).join("");
      return;
    }
    if (node.comment !== undefined) {
      node.comment = stripMarkers(node.comment);
      return;
    }
    // React draws an island again in the browser from its own copy of the words, so a line cut here
    // would come back. Its component leaves the line out itself (lib/edit/wording.ts isOff); here
    // only the marks go. A line hidden there is listed as "not drawn" in the build log, which is true.
    if (node.name === "astro-island") {
      const strip = (inner) => {
        if (inner.text !== undefined) {
          for (const part of splitMarked(inner.text).parts) if (part.key && sizes[part.key]) cut.add(part.key);
          inner.text = plain(inner.text);
        }
        if (inner.comment !== undefined) inner.comment = stripMarkers(inner.comment);
        if (inner.raw !== undefined) inner.raw = plain(inner.raw);
        if (inner.open) inner.open = plain(inner.open);
        for (const child of inner.children ?? []) strip(child);
      };
      strip(node);
      return;
    }
    if (node.raw !== undefined && hasMarkers(node.raw)) {
      const clean = plain(node.raw);
      if (node.name === "script" || node.name === "style") hashes.set(sha256(node.raw), sha256(clean));
      node.raw = clean;
    }
    if (node.name === "img" && hasMarkers(node.open)) {
      const src = node.open.match(/\ssrc\s*=\s*("[^"]*"|'[^']*')/)?.[1] ?? "";
      const { parts } = splitMarked(src.slice(1, -1));
      if (parts.length === 1 && wanted.has(parts[0].key)) {
        cut.add(parts[0].key);
        const { parent } = node;
        drop(node);
        // A caption without its photo says nothing: the whole figure goes.
        let figure = parent;
        while (figure && figure.name !== "figure") figure = figure.parent;
        if (figure && !hasMedia(figure)) {
          emptied.push(figure.parent);
          drop(figure);
        } else emptied.push(parent);
        return;
      }
    }
    // Wording with bold or links comes from lib/inline.ts already in an element that names its key.
    const sized = node.open?.match(/ data-stoin-sized="([^"]+)"/)?.[1];
    if (sized && wanted.has(sized)) {
      cut.add(sized);
      emptied.push(node.parent);
      drop(node);
      return;
    }
    if (sized) {
      node.open = sizes[sized] ? `<span class="${sizeClass(sizes[sized])}">` : "<span>";
      cut.add(sized);
    }
    if (node.open) node.open = plain(node.open);
    // A link whose words are one piece of wording goes where the owner sent it (links.mjs).
    if (node.name === "a") {
      const [key, ...others] = splitMarked(wordsIn(node)).parts.flatMap((part) => (part.key ? [part.key] : []));
      if (key && !others.length && links[key]) {
        node.open = pointTag(node.open, links[key]);
        cut.add(key);
      }
    }
    for (const child of [...node.children]) walk(child);
  };
  walk(root);
  for (const node of emptied) dropEmpty(node);
  const write = (node) => {
    if (node.text !== undefined) return node.text;
    if (node.comment !== undefined) return node.comment;
    return `${node.open}${node.raw ?? ""}${node.children.map(write).join("")}${node.close}`;
  };
  return { html: write(root), hashes, cut };
}

async function filesIn(directory) {
  const found = await Promise.all((await readdir(directory, { withFileTypes: true })).map((entry) => (entry.isDirectory() ? filesIn(join(directory, entry.name)) : [join(directory, entry.name)])));
  return found.flat();
}

/** Finishes the public build: cuts the hidden parts out of every page and every other marker. */
export async function finishPublicBuild(dist, keys = hiddenKeys(), sizes = textSizes(), links = movedLinks()) {
  if (Object.keys(sizes).length) await writeFile(join(dist, "stoin-text.css"), `${sizesCss}\n`);
  const cut = new Set();
  for (const file of await filesIn(dist)) {
    if (![".html", ".js", ".json", ".txt", ".xml", ".css", ".svg", ".webmanifest"].includes(extname(file))) continue;
    const original = await readFile(file, "utf8");
    if (!hasMarkers(original) && !original.includes("data-stoin-sized") && !original.includes("<stoin-in")) continue;
    let next = plain(original);
    if (extname(file) === ".html") {
      const page = cutHidden(original, keys, sizes, links);
      next = page.html;
      if (/class="stoin-size-/.test(next)) next = next.replace("</head>", '<link rel="stylesheet" href="/stoin-text.css"></head>');
      for (const [from, to] of page.hashes) next = next.replaceAll(from, to);
      for (const key of page.cut) cut.add(key);
      if (hasMarkers(next)) throw new Error(`Hidden parts left markers in ${relative(dist, file).split(sep).join("/")}`);
    }
    await writeFile(file, next);
  }
  return cut;
}

export function stoinHidden() {
  return {
    name: "stoin-hidden",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const keys = [...new Set([...hiddenKeys(), ...Object.keys(textSizes()), ...Object.keys(movedLinks()), ...spotKeys()])];
        const cut = await finishPublicBuild(fileURLToPath(dir));
        logger.info(`${cut.size} of ${keys.length} hidden, resized or placed parts were found on the pages.`);
        // On a page or section that isn't shown, or a template that drops the mark before drawing.
        const left = keys.filter((key) => !cut.has(key));
        if (left.length) logger.warn(`Not drawn on any page, so nothing to change: ${left.join(", ")}`);
      },
    },
  };
}
