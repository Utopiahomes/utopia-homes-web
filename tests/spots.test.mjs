// What an owner paints beside a line has to be there on the public page too (editor/spots.mjs, 2026-12-28).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cutHidden } from "../apps/web/editor/hidden.mjs";
import { mark } from "../apps/web/editor/markers.mjs";
import { readSpot } from "../apps/web/editor/spot-line.mjs";

const block = (spot, words) => `<stoin-in data-stoin-in="${spot}"><section class="added"><h2>${words}</h2></section></stoin-in>`;
const page = (...added) =>
  `<main><section class="owners" data-stoin-part="owners"><div><h2>${mark("home.owners.title", "Own a home?")}</h2><p>${mark("home.owners.text", "We can help.")}</p></div><img src="${mark("home.owners.photo", "/a.webp")}" alt="A home"></section>${added.join("")}<section>Next</section></main>`;
const built = (...added) => cutHidden(page(...added), []).html;

test("a place is read back only when it is written the way the editor writes it", () => {
  assert.deepEqual(readSpot("after 1 owners home.owners.text"), { how: "after", up: 1, section: "owners", key: "home.owners.text" });
  for (const wrong of [undefined, "", "over 1 owners home.owners.text", "after x owners home.owners.text", 'after 1 "owners home.owners.text']) assert.equal(readSpot(wrong), null);
});

test("beside a line, and the second under one line goes under the first", () => {
  const html = built(block("after 0 owners home.owners.title", "One"), block("after 0 owners home.owners.title", "Two"), block("before 1 owners home.owners.title", "Three"));
  const order = ["Three", "Own a home?", "One", "Two", "We can help.", "Next"].map((words) => html.indexOf(words));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(html, /class="added"[^>]*>|data-in="after"/);
  assert.doesNotMatch(html, /stoin-in|stoin-part|[\ue000-\ue17f]/);
});

test("in place of a photo, the photo goes", () => {
  const html = built(block("instead 0 owners home.owners.photo", "A slider"));
  assert.doesNotMatch(html, /a\.webp/);
  assert.match(html, /<section data-in="instead" class="added"><h2>A slider<\/h2><\/section><\/section><section>Next/);
});

test("when the line or its section is gone, it stays where the page's order has it", () => {
  for (const spot of ["after 0 owners home.owners.gone", "after 0 nowhere home.owners.title", "after 9 owners home.owners.title"]) {
    assert.match(built(block(spot, "Kept")), /<\/section><section class="added"><h2>Kept<\/h2><\/section><section>Next/);
  }
});

test("a place inside something the browser draws again is not used", () => {
  const html = cutHidden(`<main><section data-stoin-part="a"><astro-island><p>${mark("home.a", "Words")}</p></astro-island></section>${block("after 0 a home.a", "Kept")}</main>`, []).html;
  assert.match(html, /<\/astro-island><\/section><section class="added">/);
});
