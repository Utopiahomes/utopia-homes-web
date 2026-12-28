// One wording's own look, as text-sizes.json holds it: a size step (-2 to 2), "b" for bold with the step after
// it ("b1"), and a colour at the end ("#b85c42", "1#b85c42", "b1#b85c42").
// Colour (28 Dec 2026, the editor's word Color): a section's colours change every heading or paragraph in it, and
// the owner had clicked one line. Read here only: the build (hidden.mjs) and what React draws (lib/edit/wording.ts).
const LOOK = /^(b)?(-?[12])?(#[0-9a-f]{6})?$/i;
export const lookOf = (look) => {
  const found = typeof look === "number" ? [null, "", String(look), ""] : LOOK.exec(look ?? "") ?? [];
  return { step: Number(found[2]) || 0, bold: Boolean(found[1]), color: (found[3] ?? "").toLowerCase() };
};
export const sizeClass = (look) => {
  const { step, bold, color } = lookOf(look);
  return [step ? `stoin-size-${step < 0 ? "down" : "up"}${Math.abs(step)}` : "", bold ? "stoin-size-bold" : "", color ? `stoin-color-${color.slice(1)}` : ""].filter(Boolean).join(" ");
};
const sizeCss = { "-2": ".7em", "-1": ".84em", 1: "1.2em", 2: "1.45em" };
/** The styles for those classes. A colour wins over the section's own ("!important" in styles/looks.css). */
export const sizesCss = (sizes = {}) => {
  const colors = [...new Set(Object.values(sizes).map((look) => lookOf(look).color).filter(Boolean))].map((color) => color.slice(1));
  return [
    ...Object.entries(sizeCss).map(([step, size]) => `.${sizeClass(Number(step))}{font-size:${size}}`),
    ".stoin-size-bold{font-weight:bolder}",
    ...colors.map((color) => `.stoin-color-${color}.stoin-color-${color},.stoin-color-${color}.stoin-color-${color} *{color:#${color}!important}`),
  ].join("\n");
};
