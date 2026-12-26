// A page hidden from visitors (2026-12-25): "hide the Design page for now" only took its menu link away.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { hidePages, hideable, hiddenPages, isHidden, linkCss, withoutLinks } from "../apps/web/editor/pages-hidden.mjs";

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

test("nothing is hidden as the site is, and each page that can be is named once", () => {
  assert.deepEqual(hiddenPages(), []);
  assert.equal(new Set(hideable.map((page) => page.id)).size, hideable.length);
});
