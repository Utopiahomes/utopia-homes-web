import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { splitMarked } from "./markers.mjs";
import { readSpot } from "./spot-line.mjs";

// Something the owner added, put exactly where they painted it: between two lines of a section, or in place
// of one of its photos (2026-12-28).
//
// Why (Ray): "an ability to paint the location where you want the item to be. The biggest issue is connecting
// the actions with the locations." Until then an added part could only go between two whole sections, so
// painting beside a paragraph put it somewhere else. An added block says its place in one line, "spot":
//
//   after 1 owners owners.text     after the element one level up from the line owners.text, in section "owners"
//   instead 0 owners owners.photo  in place of that photo
//
// The page is written with the block in the order of the sections, inside <stoin-in>; this step, on the finished
// page, moves it. When the line or its section isn't on the page any more, the block stays where the order has it.
// editor/bridge.js does the same in the editing copy (spotAt), from the same line.

const layoutPath = fileURLToPath(new URL("../src/site-content/layout.json", import.meta.url));

/** The lines and photos something is placed beside: the public build marks them, so this step can find them. */
export function spotKeys(path = layoutPath) {
  const pages = Object.values(JSON.parse(readFileSync(path, "utf8")));
  const spots = pages.flatMap((page) => Object.values(page?.added ?? {})).map((block) => readSpot(block.spot));
  return [...new Set(spots.filter(Boolean).map((spot) => spot.key))];
}

const all = (node, found = []) => {
  found.push(node);
  for (const child of node.children ?? []) all(child, found);
  return found;
};
const attribute = (node, name) => node.open?.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const within = (node, test) => Boolean(node) && (test(node) || within(node.parent, test));

/** The element a line or photo is in, inside one section. None for what the browser draws again (an island). */
function holder(section, key) {
  for (const node of all(section)) {
    if (node !== section && node.name === "stoin-in") continue;
    let found = null;
    if (node.text !== undefined && splitMarked(node.text).parts.some((part) => part.key === key)) found = node.parent;
    else if (node.name === "img" && splitMarked(attribute(node, "src") ?? "").parts.some((part) => part.key === key)) found = node;
    if (found && found.open?.includes("data-stoin-sized=")) found = found.parent;
    if (!found && attribute(node, "data-stoin-sized") === key) found = node.parent;
    if (found) return within(found, (one) => one.name === "astro-island" || one.name === "stoin-in") ? null : found;
  }
  return null;
}

/** Moves every <stoin-in> of one parsed page (hidden.mjs parse) to its place. Returns the keys it used. */
export function putInPlace(root) {
  const used = new Set();
  const nodes = all(root);
  const parts = new Map();
  for (const node of nodes) {
    const id = attribute(node, "data-stoin-part");
    if (id === undefined) continue;
    if (!parts.has(id)) parts.set(id, node);
    node.open = node.open.replace(/\sdata-stoin-part="[^"]*"/, "");
  }
  const last = new Map();
  for (const wrap of nodes.filter((node) => node.name === "stoin-in")) {
    const spot = readSpot(attribute(wrap, "data-stoin-in"));
    const section = spot && parts.get(spot.section);
    let target = section ? holder(section, spot.key) : null;
    for (let level = 0; target && level < spot.up; level += 1) target = target.parent;
    if (target && spot.how === "instead" && target.parent?.name === "picture") target = target.parent;
    const inside = target && target !== section && within(target, (one) => one === section);
    const content = wrap.children;
    const home = wrap.parent;
    if (!inside) {
      // Its place is gone: where the page's order has it.
      home.children.splice(home.children.indexOf(wrap), 1, ...content);
      for (const child of content) child.parent = home;
      continue;
    }
    used.add(spot.key);
    home.children.splice(home.children.indexOf(wrap), 1);
    const first = content.find((child) => child.open);
    if (first) first.open = first.open.replace(/^(<[a-zA-Z][\w-]*)/, `$1 data-in="${spot.how}"`);
    const row = target.parent;
    for (const child of content) child.parent = row;
    if (spot.how === "instead") row.children.splice(row.children.indexOf(target), 1, ...content);
    else if (spot.how === "before") row.children.splice(row.children.indexOf(target), 0, ...content);
    else {
      // The second thing painted under one line goes under the first.
      const under = last.get(target) ?? target;
      row.children.splice(row.children.indexOf(under) + 1, 0, ...content);
      if (content.length) last.set(target, content.at(-1));
    }
  }
  return used;
}
