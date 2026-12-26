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
