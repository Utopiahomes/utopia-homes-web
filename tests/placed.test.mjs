// A section shown on another page as itself (2026-12-23): an owner's designed section, moved to another
// page, came out as an icon grid, a checklist or plain text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { placeSections } from "../apps/web/editor/placed.mjs";

const head = (extra, hash) => `<head><meta http-equiv="content-security-policy" content="default-src 'self'; script-src 'self' 'sha256-${hash}'; style-src 'self'">${extra}</head>`;
const section = '<section class="split"><h2>What we buy</h2><script>go()</script></section>';
const strategy = `<html>${head('<link rel="stylesheet" href="/_astro/strategy.css">', "strategy")}<body><!--stoin-lend strategy/criteria-->${section}<!--/stoin-lend--></body></html>`;
const home = `<html>${head('<link rel="stylesheet" href="/_astro/home.css">', "home")}<body><p>Hi</p><stoin-placed data-stoin-placed="strategy/criteria" data-motion="rise"></stoin-placed></body></html>`;

test("the section goes in whole, with what its page needs to draw it", () => {
  const { pages, missing } = placeSections(new Map([["index.html", home], ["strategy/index.html", strategy]]));
  const made = pages.get("index.html");
  assert.ok(made.includes(section.replace('<section', '<section data-motion="rise"')));
  assert.ok(made.includes('href="/_astro/strategy.css"') && made.includes('href="/_astro/home.css"'));
  assert.ok(made.includes("script-src 'self' 'sha256-home' 'sha256-strategy'"));
  assert.ok(!pages.get("strategy/index.html").includes("What we buy"));
  assert.equal(missing.size, 0);
});

test("in the editing copy it keeps the name the editor knows it by", () => {
  const edit = home.replace('data-motion="rise"', 'data-stoin-section="criteria" data-stoin-added data-stoin-type="placed"');
  const made = placeSections(new Map([["index.html", edit], ["strategy/index.html", strategy]])).pages.get("index.html");
  assert.ok(made.includes('<section data-stoin-placed="strategy/criteria" data-stoin-section="criteria"'));
});

test("a section no page has any more leaves nothing behind, and other pages are untouched", () => {
  const plain = "<html><head></head><body>Same</body></html>";
  const { pages, missing } = placeSections(new Map([["index.html", home], ["about/index.html", plain]]));
  assert.ok(!pages.get("index.html").includes("stoin-placed"));
  assert.ok(!pages.has("about/index.html"));
  assert.deepEqual([...missing], ["strategy/criteria"]);
});
