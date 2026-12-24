import { rowLists } from "./row-lists.mjs";

// Rows of a list written in the site's code: add one, take one out, change their order.
//
// Why (24 Dec 2026): on a client's home page "add a seventh service", "take this service out", "move it
// above ..." and "add a person to the team" all went to the Stoin team, because the lists were fixed
// lengths in the code and the editor only orders lists in lists.json.
//
// Which rows show, and in what order, is a lists.json entry of "r<index>" ids into the site's own
// array, so a row's wording keys never move and a row taken out keeps its words. No entry shows every
// row. For adding, the edit copy carries a few spare rows after the real ones, hidden until the owner
// or the synth puts one on the page, so preview, undo and clicking work as for any other row. The
// adapter (scripts/apply-site-edits.mjs) writes a spare into the site's file when it is used.
// Dropped: rows kept inside lists.json as added sections are, which needed their own keys everywhere.

export { rowLists };
export const SPARE_ROWS = 3;
export const MAX_STORED = 40;

export const rowId = (index) => `r${index}`;
const at = (data, path) => path.reduce((value, name) => value?.[name], data);

/** The lists in one wording file, as [name, list]. */
export const listsIn = (file, lists = rowLists) => Object.entries(lists).filter(([, list]) => list.file === file);

/** A copy of a wording file with every list `extra` rows longer than it is, never past MAX_STORED. */
export function withSpareRows(file, data, lists = rowLists, extra = SPARE_ROWS) {
  const found = listsIn(file, lists);
  if (!found.length) return data;
  const next = structuredClone(data);
  for (const [, list] of found) {
    const rows = at(next, list.path);
    for (let i = 0; i < extra && rows.length < MAX_STORED; i += 1) rows.push(structuredClone(list.sample));
  }
  return next;
}

/** How many real rows each list of a wording file has. */
export const countRows = (file, data, lists = rowLists) => Object.fromEntries(listsIn(file, lists).map(([name, list]) => [name, at(data, list.path).length]));

/** For the adapter: the spare rows `edits` use, written into the wording files. `read(file)` gives a
 * file's JSON to change; `start(name, ids)` gives a list its lists.json entry if it has none. Returns the files that got rows. */
export function writeSpareRows(edits, read, start, lists = rowLists) {
  const grown = new Set();
  for (const [name, list] of Object.entries(lists)) {
    let last = -1;
    for (const { source, value } of edits) {
      if (source?.kind === "order" && source.list === name) {
        let ids = [];
        try {
          ids = JSON.parse(value);
        } catch {
          // The order edit itself is refused with a reason.
        }
        for (const id of Array.isArray(ids) ? ids : []) if (/^r\d{1,3}$/.test(id)) last = Math.max(last, Number(id.slice(1)));
      } else if (Array.isArray(source?.pointer) && source.file?.endsWith(`/${list.file}.json`) && list.path.every((part, i) => source.pointer[i] === part)) {
        const index = source.pointer[list.path.length];
        if (Number.isInteger(index)) last = Math.max(last, index);
      }
    }
    if (last < 0) continue;
    const rows = at(read(list.file), list.path);
    const real = rows.length;
    if (last < real) continue;
    if (last >= real + SPARE_ROWS || last >= MAX_STORED) throw new Error("that row isn't in the list");
    while (rows.length <= last) rows.push(structuredClone(list.sample));
    grown.add(list.file);
    // Without an entry every row shows, so a new row that isn't put on the page would.
    start(name, Array.from({ length: real }, (_, index) => rowId(index)));
  }
  return grown;
}
