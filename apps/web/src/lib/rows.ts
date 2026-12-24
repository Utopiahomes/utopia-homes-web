// Rows of the lists in editor/row-lists.mjs, for the pages that draw them (editor/rows.mjs says why).
// In the edit copy every row is on the page and the ones not shown are hidden, so the editor shows a
// new order, a row taken out or a new one straight away (editor/bridge.js).
import { content, rowCounts } from "./content";
import { rowId, rowLists } from "../../editor/rows.mjs";
import { stripMarkers } from "../../editor/markers.mjs";

export type RowList = keyof typeof rowLists;
const editMode = import.meta.env.PUBLIC_EDIT_MODE === "1";

export function shownRows<Row>(list: RowList, rows: readonly Row[]) {
  const real = Array.from({ length: rowCounts[list] ?? rows.length }, (_, index) => rowId(index));
  const saved = (content.lists as Record<string, string[] | undefined>)[list];
  const ids = saved ? saved.filter((id) => real.includes(id)) : real;
  const all = rows.map((_, index) => rowId(index));
  const drawn = editMode ? [...ids, ...all.filter((id) => !ids.includes(id))] : ids;
  return drawn.map((id, index) => ({
    id,
    row: rows[Number(id.slice(1))]!,
    /** Its place on the page, "01": the bridge counts again when the order changes. */
    number: String(index + 1).padStart(2, "0"),
    attributes: (editMode ? { "data-stoin-list-item": id, ...(ids.includes(id) ? {} : { hidden: true }) } : {}) as Record<string, string | boolean>,
  }));
}

/** Marks the element whose children are the rows (edit copy only). */
export const rowsAttributes = (list: RowList): Record<string, string> => (editMode ? { "data-stoin-list": list } : {});

/** The editor's description of the list (edit copy only), for a <template> beside it. */
export function rowsMeta(list: RowList, rows: readonly unknown[]) {
  if (!editMode) return "";
  const { file, path, label, max, names } = rowLists[list] as { file: string; path: string[]; label: string; max: number; names?: string[] };
  const real = rowCounts[list] ?? rows.length;
  const title = (row: unknown) => stripMarkers(typeof row === "string" ? row : (names ?? []).map((name) => (row as Record<string, string>)[name]).join(": ")).slice(0, 120);
  const choices = rows.map((row, index) => (index < real ? { id: rowId(index), title: title(row) } : { id: rowId(index), title: `A new one (${index - real + 1})`, spare: true }));
  return JSON.stringify({ list, label, min: 1, max, rows: [file, ...path].join("."), choices, default: choices.filter((_, index) => index < real).map((choice) => choice.id) });
}
