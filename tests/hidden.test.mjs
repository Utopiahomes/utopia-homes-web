// Taking any line or photo off a page (decision D16, 2026-12-23): an owner asked for thirteen days.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutHidden, finishPublicBuild } from "../apps/web/editor/hidden.mjs";
import { mark, markContent, stripMarkers } from "../apps/web/editor/markers.mjs";
import { sha256 } from "../apps/web/editor/transform-html.mjs";

const cut = (html, ...keys) => cutHidden(html, keys).html;

test("a line goes with the elements that held only it", () => {
  assert.equal(cut(`<section><div class="top"><h2>${mark("a.t", "Growth")}</h2></div><p>Stays</p></section>`, "a.t"), "<section><p>Stays</p></section>");
  assert.equal(cut(`<ul><li><svg><path d="M0"/></svg>${mark("a.one", "One")}</li><li>Two</li></ul>`, "a.one"), "<ul><li>Two</li></ul>");
  assert.equal(cut(`<p><a class="button" href="/x">${mark("a.b", "Call us")}</a></p><p>x</p>`, "a.b"), "<p>x</p>");
});

test("what shares its block stays", () => {
  assert.equal(cut(`<p><b>Rate</b> ${mark("a.v", "5%")}</p>`, "a.v"), "<p><b>Rate</b> </p>");
  assert.equal(cut(`<a href="/"><img src="/images/logo.png" alt="">${mark("a.n", "Name")}</a>`, "a.n"), '<a href="/"><img src="/images/logo.png" alt=""></a>');
  assert.equal(cut(`<div><svg></svg><p>${mark("a.p", "Words")}</p></div>`, "a.p"), "<div><svg></svg></div>");
});

test("a section and an empty place a script fills stay", () => {
  assert.equal(cut(`<section class="photo-band"><h2>${mark("a.t", "Hi")}</h2></section>`, "a.t"), '<section class="photo-band"></section>');
  assert.equal(cut(`<div><div data-map="x"></div><p>${mark("a.t", "Hi")}</p></div>`, "a.t"), '<div><div data-map="x"></div></div>');
});

test("a photo goes with its frame, and its caption with it", () => {
  const photo = `<img class="wide" src="${mark("a.photo", "/images/x.webp")}" alt="${mark("a.alt", "Chart")}">`;
  assert.equal(cut(`<div><div class="frame">${photo}</div><p>Text</p></div>`, "a.photo"), "<div><p>Text</p></div>");
  assert.equal(cut(`<div><figure>${photo}<figcaption>Source</figcaption></figure><p>Text</p></div>`, "a.photo"), "<div><p>Text</p></div>");
});

test("the page's frame, titles and alt texts keep, and scripts get a correct hash", () => {
  const body = JSON.stringify({ name: mark("a.t", "Growth") });
  const page = cutHidden(`<html><head><title>${mark("a.t", "Growth")}</title><script type="application/ld+json">${body}</script></head><body><main><h1>${mark("a.t", "Growth")}</h1></main></body></html>`, ["a.t"]);
  assert.equal(page.html, '<html><head><title>Growth</title><script type="application/ld+json">{"name":"Growth"}</script></head><body><main></main></body></html>');
  assert.equal(page.hashes.get(sha256(body)), sha256(stripMarkers(body)));
  assert.deepEqual([...page.cut], ["a.t"]);
});

test("everything else in the page is written back as it was", () => {
  const html = `<!DOCTYPE html><div data-x='a > b' hidden><br><input value="1 < 2"><script>if (1 < 2) { "</div>" }</script><!-- note --></div> 3 < 4 `;
  assert.equal(cut(html + `<p>${mark("a.t", "Off")}</p>`, "a.t"), html);
});

test("a line the owner broke in two is drawn in two", () => {
  assert.equal(cut(`<p>${mark("a.t", "One\nTwo")}</p><option>${mark("a.o", "A\nB")}</option>`), "<p>One<br>Two</p><option>A\nB</option>");
  assert.equal(cutHidden(`<p>${mark("a.t", "One\nTwo")}</p>`, [], { "a.t": "b" }).html, '<p><span class="stoin-size-bold">One<br>Two</span></p>');
  const data = markContent("home", { a: "One\nTwo", b: "Three" }, new Set());
  assert.equal(data.b, "Three");
  assert.notEqual(data.a, "One\nTwo");
  assert.equal(markContent("layout", { a: "One\nTwo" }, new Set()).a, "One\nTwo");
});

test("some of a line's words are bold or a link, and data keeps the words alone", () => {
  const line = "Homes for **28 guests** &amp; [our story](/about?a=1&amp;b=2)";
  assert.equal(cut(`<p>${mark("a.t", line)}</p>`), '<p>Homes for <strong>28 guests</strong> &amp; <a href="/about?a=1&amp;b=2">our story</a></p>');
  // Not a link inside a link or a button, and nothing at all where no element can stand.
  assert.equal(cut(`<a href="/x"><b>${mark("a.t", line)}</b></a>`), '<a href="/x"><b>Homes for <strong>28 guests</strong> &amp; our story</b></a>');
  assert.equal(cut(`<title>${mark("a.t", line)}</title><option>${mark("a.t", line)}</option><img alt="${mark("a.t", line)}">`), '<title>Homes for 28 guests &amp; our story</title><option>Homes for 28 guests &amp; our story</option><img alt="Homes for 28 guests &amp; our story">');
  // Data in a script keeps its own backslashes.
  assert.equal(cut(`<script type="application/ld+json">${JSON.stringify({ a: mark("a.t", 'The "**big**" one') })}</script>`), '<script type="application/ld+json">{"a":"The \\"big\\" one"}</script>');
  // With the whole line's size, in two lines, and an address that isn't safe.
  assert.equal(cutHidden(`<p>${mark("a.t", "**One**\nTwo")}</p>`, [], { "a.t": 1 }).html, '<p><span class="stoin-size-up1"><strong>One</strong><br>Two</span></p>');
  assert.equal(cut(`<p>${mark("a.t", "[x](javascript:alert)")}</p>`), "<p>x</p>");
  // A star or a bracket alone is wording.
  assert.equal(cut(`<p>${mark("a.t", "5 * 4 [sic]")}</p>`), "<p>5 * 4 [sic]</p>");
  const data = markContent("home", { a: "Now **open**", b: "5 * 4" }, new Set());
  assert.notEqual(data.a, "Now **open**");
  assert.equal(data.b, "5 * 4");
});

test("one wording gets bold, at its own size or another", () => {
  const sizes = { "a.t": "b", "a.b": "b1" };
  assert.equal(cutHidden(`<p>${mark("a.t", "Bold")} and ${mark("a.o", "own")}</p>`, [], sizes).html, '<p><span class="stoin-size-bold">Bold</span> and own</p>');
  assert.equal(cutHidden(`<p>${mark("a.b", "Both")}</p>`, [], sizes).html, '<p><span class="stoin-size-up1 stoin-size-bold">Both</span></p>');
});

test("one wording gets smaller or larger, with its bold and links", () => {
  const sizes = { "a.t": -1, "a.b": 2 };
  assert.equal(cutHidden(`<p>${mark("a.t", "Small")} and ${mark("a.o", "own")}</p>`, [], sizes).html, '<p><span class="stoin-size-down1">Small</span> and own</p>');
  assert.equal(cutHidden(`<p><span data-stoin-sized="a.b">Go <b>now</b></span></p>`, [], sizes).html, '<p><span class="stoin-size-up2">Go <b>now</b></span></p>');
  assert.equal(cutHidden(`<div><p><span data-stoin-sized="a.b">Go <b>now</b></span></p><i>x</i></div>`, ["a.b"], sizes).html, "<div><i>x</i></div>");
});

test("words React draws again in the browser are left to its component", () => {
  const island = `<astro-island props="${mark("a.t", "Hi")}"><h1>${mark("a.t", "Hi")}</h1></astro-island>`;
  assert.equal(cut(`<div>${island}<p>${mark("a.p", "Off")}</p></div>`, "a.t", "a.p"), '<div><astro-island props="Hi"><h1>Hi</h1></astro-island></div>');
});

test("the public build marks only what is off", () => {
  const data = markContent("home", { hero: { title: "One", text: "Two" } }, new Set(["home.hero.text"]));
  assert.equal(data.hero.title, "One");
  assert.equal(data.hero.text, mark("home.hero.text", "Two"));
});

test("a button goes where the owner sent it, and only that one", () => {
  const page = `<a class="b" href="/stays" target="_blank" rel="noopener"><span>${mark("home.a.link", "See homes")}</span> <i>→</i></a><a href="/x">${mark("home.b.link", "Other")}</a><a href="/y">${mark("home.a.link", "See")} ${mark("home.c", "both")}</a>`;
  const { html } = cutHidden(page, [], {}, { "home.a.link": "/contact" });
  assert.equal(html, '<a class="b" href="/contact"><span>See homes</span> <i>→</i></a><a href="/x">Other</a><a href="/y">See both</a>');
  assert.match(cutHidden(page, [], {}, { "home.a.link": "https://cal.com/a?b=1&c=2" }).html, /href="https:\/\/cal\.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener">/);
});

test("the marker patterns survive the build's own clean-up of scripts", async () => {
  for (const file of ["lib/edit/markers.ts", "apps/web/editor/markers.mjs"]) {
    const patterns = (await readFile(new URL(`../${file}`, import.meta.url), "utf8")).split("\n").filter((line) => /^const \w+ = \//.test(line));
    assert.ok(patterns.length >= 2, file);
    for (const line of patterns) assert.equal(stripMarkers(line), line, file);
  }
});

// 28 Dec 2026: a menu name made bold had its class and no stylesheet when nothing else on the page was marked.
test("a header name that brings its own look gets the stylesheet", async () => {
  const dist = await mkdtemp(join(tmpdir(), "stoin-look-"));
  try {
    const page = join(dist, "index.html");
    await writeFile(page, '<html><head></head><body><a href="/stays"><span class="stoin-size-bold">Stays</span></a></body></html>');
    await writeFile(join(dist, "plain.html"), "<html><head></head><body><p>Stays</p></body></html>");
    await finishPublicBuild(dist, [], { "navigation.header.links.stays": "b" }, {});
    assert.match(await readFile(page, "utf8"), /stoin-text\.css/);
    assert.doesNotMatch(await readFile(join(dist, "plain.html"), "utf8"), /stoin-text\.css/);
  } finally {
    await rm(dist, { recursive: true });
  }
});
