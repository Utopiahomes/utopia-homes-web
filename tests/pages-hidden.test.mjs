// A page hidden from visitors (2026-12-25): "hide the Design page for now" only took its menu link away.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { deletedPages, hidePages, hideable, hiddenPages, isHidden, linkCss, withoutLinks } from "../apps/web/editor/pages-hidden.mjs";

test("a hidden page, its pages and every trace of it leave the finished site; the others stay", async () => {
  const dist = await mkdtemp(join(tmpdir(), "pages-hidden-"));
  try {
    for (const folder of ["design/quote", "designers"]) await mkdir(join(dist, folder), { recursive: true });
    for (const page of ["design/index.html", "design/quote/index.html", "designers/index.html"]) await writeFile(join(dist, page), "<head></head>");
    await writeFile(join(dist, "index.html"), '<head></head><p>See <a href="/design">our design work</a> first.</p><a href="/design?x=1">Design</a>');
    await writeFile(join(dist, "sitemap.xml"), "<urlset>\n<url>\n<loc>https://a.com/design</loc>\n</url>\n<url>\n<loc>https://a.com/designers</loc>\n</url>\n</urlset>\n");
    await writeFile(join(dist, "llms.txt"), "- [Design](https://a.com/design): x\n- [Designers](https://a.com/designers): y\n");
    await hidePages(dist, ["/design"]);
    await assert.rejects(stat(join(dist, "design")));
    await stat(join(dist, "designers/index.html"));
    const home = await readFile(join(dist, "index.html"), "utf8");
    assert.match(home, /<p>See our design work first\.<\/p><a href="\/design\?x=1">/);
    assert.match(home, /stoin-pages\.css/);
    assert.equal(await readFile(join(dist, "sitemap.xml"), "utf8"), "<urlset>\n<url>\n<loc>https://a.com/designers</loc>\n</url>\n</urlset>\n");
    assert.equal(await readFile(join(dist, "llms.txt"), "utf8"), "- [Designers](https://a.com/designers): y\n");
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});

test("only the page itself and those under it count as hidden", () => {
  for (const address of ["/design", "/design/", "/design/quote?a=1", "https://a.com/design#top"]) assert.equal(isHidden(address, ["/design"]), true, address);
  for (const address of ["/", "/designers", "/about/design", "https://a.com"]) assert.equal(isHidden(address, ["/design"]), false, address);
  assert.doesNotMatch(linkCss(["/design"]), /\^="\/design"/);
  const alone = '<head></head><p><a href="/design">Design</a></p>';
  assert.match(withoutLinks(alone, ["/design"]), /<a href="\/design">/, "a link with nothing around it is hidden by the style");
});

test("a deleted page's address forwards, its links go, the pages under it stay", async () => {
  // Ray, 2026-12-30: "we need to be able to delete pages".
  const dist = await mkdtemp(join(tmpdir(), "pages-deleted-"));
  try {
    for (const folder of ["about/ray", "campaigns/summer"]) await mkdir(join(dist, folder), { recursive: true });
    for (const page of ["about/index.html", "about/ray/index.html", "campaigns/summer/index.html"]) await writeFile(join(dist, page), "<head></head>whole page");
    await writeFile(join(dist, "index.html"), '<head></head><p>Read <a href="/about">about us</a> and <a href="/about/ray">Ray</a>.</p>');
    await writeFile(join(dist, "sitemap.xml"), "<urlset>\n<url>\n<loc>https://a.com/about</loc>\n</url>\n<url>\n<loc>https://a.com/about/ray</loc>\n</url>\n</urlset>\n");
    const lists = join(dist, "lists.json");
    // Summer forwards to About, which is deleted too: on to where About goes.
    await writeFile(lists, JSON.stringify({ "pages-deleted": ["to-about", "campaigns--summer", "to-stays", "about"] }));
    const gone = deletedPages(lists);
    assert.deepEqual([...gone], [["/campaigns/summer", "/stays"], ["/about", "/stays"]]);
    await hidePages(dist, [], gone);
    for (const page of ["about", "campaigns/summer"]) {
      const left = await readFile(join(dist, page, "index.html"), "utf8");
      assert.match(left, /http-equiv="refresh" content="0;url=\/stays"/);
      assert.doesNotMatch(left, /whole page/);
    }
    assert.match(await readFile(join(dist, "about/ray/index.html"), "utf8"), /whole page/);
    assert.match(await readFile(join(dist, "index.html"), "utf8"), /<p>Read about us and <a href="\/about\/ray">Ray<\/a>\.<\/p>/);
    const css = await readFile(join(dist, "stoin-pages.css"), "utf8");
    assert.match(css, /a\[href="\/about"\]/);
    assert.doesNotMatch(css, /\/about\//);
    assert.doesNotMatch(await readFile(join(dist, "sitemap.xml"), "utf8"), /about<\/loc>/);
    // Two that forward to each other, or to a hidden page, go home.
    await writeFile(lists, JSON.stringify({ "pages-deleted": ["to-b", "a", "to-a", "b", "to-faq", "c"], "pages-hidden": ["faq"] }));
    assert.deepEqual([...deletedPages(lists).values()], ["/", "/", "/"]);
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});

test("nothing is hidden as the site is, and each page that can be is named once", () => {
  assert.deepEqual(hiddenPages(), []);
  assert.equal(deletedPages().size, 0);
  assert.equal(new Set(hideable.map((page) => page.id)).size, hideable.length);
});
