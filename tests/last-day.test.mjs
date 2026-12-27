// A section's last day (2026-12-24): old offers and events stayed on businesses' pages after their date.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bannerOver, ended, isDay, today } from "../apps/web/src/lib/last-day.mjs";

test("a section shows through its last day and is gone the day after", () => {
  const until = { sale: "2027-01-03", show: "2027-02-01" };
  assert.deepEqual(ended(until, "2027-01-03"), []);
  assert.deepEqual(ended(until, "2027-01-04"), ["sale"]);
  assert.deepEqual(ended(undefined, "2027-01-04"), []);
});

test("the day is the site's own, not the server's", () => {
  const now = new Date("2027-01-04T03:00:00Z");
  assert.equal(today(now, "America/New_York"), "2027-01-03");
  assert.equal(today(now, "Europe/Paris"), "2027-01-04");
});

test("only real days are taken", () => {
  assert.equal(isDay("2027-01-03"), true);
  for (const bad of ["2027-02-30", "2027-13-01", "3 January", ""]) assert.equal(isDay(bad), false);
});

test("the banner shows through its last day, and a banner without one stays", () => {
  assert.equal(bannerOver("2027-01-03", "2027-01-03"), false);
  assert.equal(bannerOver("2027-01-03", "2027-01-04"), true);
  for (const none of [undefined, "none"]) assert.equal(bannerOver(none, "2027-01-04"), false);
});
