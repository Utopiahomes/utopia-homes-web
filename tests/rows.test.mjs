// Rows of a list written in the site's code: add one, take one out, reorder (editor/rows.mjs).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { countRows, rowLists, SPARE_ROWS, withSpareRows } from "../apps/web/editor/rows.mjs";

const root = resolve(import.meta.dirname, "..");
const folder = "apps/web/src/site-content";
const [name, list] = Object.entries(rowLists)[0];
const field = (list.names ?? [])[0];
const file = `${folder}/${list.file}.json`;
const get = (data) => list.path.reduce((value, part) => value[part], data);
let sandbox;

const read = (path) => JSON.parse(readFileSync(join(sandbox, path), "utf8"));
const run = (edits) => {
  const result = spawnSync(process.execPath, [join(sandbox, "scripts", "apply-site-edits.mjs")], { input: JSON.stringify({ edits }), encoding: "utf8" });
  return { status: result.status, output: JSON.parse(result.stdout) };
};
const order = (previous, value) => ({ source: { file: `${folder}/lists.json`, kind: "order", list: name }, previous: JSON.stringify(previous), value: JSON.stringify(value) });
const words = (index, value) => ({ source: { file, pointer: [...list.path, index, field] }, previous: list.sample[field], value });

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "rows-"));
  mkdirSync(join(sandbox, "scripts"));
  mkdirSync(join(sandbox, "apps/web/src/content/thinking"), { recursive: true });
  cpSync(join(root, "scripts", "apply-site-edits.mjs"), join(sandbox, "scripts", "apply-site-edits.mjs"));
  cpSync(join(root, folder), join(sandbox, folder), { recursive: true });
  for (const part of ["rows.mjs", "row-lists.mjs", "links.mjs"]) cpSync(join(root, "apps/web/editor", part), join(sandbox, "apps/web/editor", part));
  cpSync(join(root, "apps/web/src/lib/last-day.mjs"), join(sandbox, "apps/web/src/lib/last-day.mjs"));
});
afterEach(() => rmSync(sandbox, { recursive: true, force: true }));

test("every named list is in the site's wording, with samples of the same shape", () => {
  for (const [id, entry] of Object.entries(rowLists)) {
    const rows = entry.path.reduce((value, part) => value?.[part], read(`${folder}/${entry.file}.json`));
    assert.ok(Array.isArray(rows) && rows.length >= 1 && rows.length <= entry.max, id);
    const shape = (row) => (typeof row === "string" ? "text" : Object.keys(row).sort().join());
    for (const row of rows) assert.equal(shape(row), shape(entry.sample), id);
  }
});

test("the edit copy has spare rows after the real ones, and the file is left alone", () => {
  const data = read(file);
  const more = withSpareRows(list.file, data);
  assert.equal(get(more).length, get(data).length + SPARE_ROWS);
  assert.deepEqual(get(more).slice(0, get(data).length), get(data));
  assert.equal(countRows(list.file, data)[name], get(read(file)).length);
});

test("a row is added, with its words, in its place", () => {
  const before = get(read(file));
  const ids = before.map((_, index) => `r${index}`);
  const fresh = `r${before.length}`;
  const next = [ids[0], fresh, ...ids.slice(1)];
  const { status, output } = run([order(ids, next), words(before.length, "Added row")]);
  assert.equal(status, 0, JSON.stringify(output));
  assert.deepEqual(get(read(file)), [...before, { ...list.sample, [field]: "Added row" }]);
  assert.deepEqual(read(`${folder}/lists.json`)[name], next);
});

test("a new row's words alone never put it on the page", () => {
  const before = get(read(file));
  assert.equal(run([words(before.length, "Not placed")]).status, 0);
  assert.deepEqual(read(`${folder}/lists.json`)[name], before.map((_, index) => `r${index}`));
});

test("a row taken out keeps its words, and one the list never had is refused", () => {
  const before = get(read(file));
  const ids = before.map((_, index) => `r${index}`);
  assert.equal(run([order(ids, ids.slice(1))]).status, 0);
  assert.deepEqual(get(read(file)), before);
  assert.equal(run([order(ids.slice(1), [...ids, "r39"])]).status, 1);
  assert.deepEqual(read(`${folder}/lists.json`)[name], ids.slice(1));
});
