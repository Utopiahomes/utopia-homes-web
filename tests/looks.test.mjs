// Every look the editor may offer is drawn (2026-12-26): "center the text" was saved, said to be done and
// changed nothing, because the build took the setting and no style read it.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const read = (path) => readFile(new URL(`../apps/web/src/${path}`, import.meta.url), "utf8");

test("each look named to the editor has an attribute, and a style that reads it", async () => {
  const [source, css, play] = await Promise.all([read("lib/looks.ts"), read("styles/looks.css"), read("lib/looks-play.ts")]);
  const looks = [...source.match(/export const looks = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map(([, name]) => name);
  assert.ok(looks.length >= 6);
  for (const look of looks) {
    const attribute = source.match(new RegExp(`${look}: "(data-[\\w-]+)"`))?.[1];
    assert.ok(attribute, `${look} has no attribute`);
    assert.ok(css.includes(`[${attribute}`), `${look} is drawn by no style`);
  }
  // A section names this one for itself, where its photo sits beside words.
  assert.ok(source.includes('["photoWidth"]') && css.includes("[data-photo-width]"), "photoWidth is drawn by no style");
  for (const [, variable] of css.matchAll(/var\((--look-[\w-]+)\)/g)) assert.ok(play.includes(variable), `${variable} is never set`);
});

// The editing copy shows a look as soon as it is asked for (26 Dec 2026): it drew none, so an owner was told
// "I centered it", saw nothing change, and could only find out by publishing.
test("each look the build draws is drawn in the editing copy too", async () => {
  const [source, play, bridge] = await Promise.all([read("lib/looks.ts"), read("lib/looks-play.ts"), read("../editor/bridge.js")]);
  const attributes = [...source.match(/const attribute = \{([^}]+)\}/)[1].matchAll(/(\w+): "(data-[\w-]+)"/g)];
  assert.ok(attributes.length >= 8);
  for (const [, look, attribute] of attributes) assert.ok(bridge.includes(`${look}: ["${attribute}"`), `${look} is missing from LOOKS in editor/bridge.js`);
  for (const [variable] of play.matchAll(/--[\w-]+(?=")/g)) assert.ok(bridge.includes(`"${variable}"`), `${variable} is never set in the editing copy`);
});

// The editor's words (27 Dec 2026): a slider's way, a gallery's columns and a picture's place are shown the moment
// they are picked. A setting the editing copy doesn't keep in step would change nothing until Publish.
test("each setting of an added section that its page reads is kept in step in the editing copy", async () => {
  const [section, schema, bridge, css, slider] = await Promise.all([read("components/AddedSection.astro"), read("lib/content-schema.ts"), read("../editor/bridge.js"), read("styles/added.css"), read("lib/slider.ts")]);
  const names = [...section.matchAll(/\{\.\.\.set\("([^"]+)"\)\}/g)].flatMap(([, found]) => found.split(" "));
  assert.deepEqual([...names].sort(), ["across", "direction", "look", "show", "speed", "stars"]);
  for (const name of names) {
    assert.ok(schema.includes(`{ name: "${name}", kind: "choice"`), `${name} is not in the catalog`);
    assert.ok(css.includes(`[data-${name}=`) || slider.includes(`dataset.${name}`), `nothing reads data-${name}`);
  }
  assert.ok(bridge.includes("[data-stoin-set]") && bridge.includes('message.type === "where"'));
});

// "Have those three sections be one slider, which would include the text" (28 Dec 2026). A list the editor offers to
// slide must be one the script and the styles move, and its section must be the list's parent: the arrows go beside it.
test("a list of cards that can slide is marked, offered, moved and styled", async () => {
  const [looks, slider, css, schema, section, home, stays] = await Promise.all([read("lib/looks.ts"), read("lib/slider.ts"), read("styles/added.css"), read("lib/content-schema.ts"), read("components/AddedSection.astro"), read("pages/index.astro"), read("pages/stays/index.astro")]);
  assert.match(home, /class="home-featured-grid" data-slides>/);
  assert.match(stays, /<div><div class="property-grid" data-slides>/);
  assert.ok(looks.includes("data-slides") && slider.includes('"[data-slides]"') && css.includes("[data-slider-look] [data-slides]"));
  const kinds = [...schema.matchAll(/type: "(\w+)",\r?\n    slides: true/g)].map(([, type]) => type).sort();
  assert.deepEqual(kinds, ["cards", "gallery", "reviews", "team"]);
  assert.equal(section.match(/<ul class="row-\w+" data-slides/g).length, kinds.length);
});
