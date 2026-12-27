import "./markdown-inline.js";

// Bold for a few words of a line, and a link in one (27 Dec 2026). Why: asked for one word in bold, the synth
// could only offer the whole line, because a page here printed **the marks** as typed. New sites draw them in each
// component (their lib/inline.ts); here it is done once on the finished pages, like a taken-off line (hidden.mjs),
// so every line has it, hand-built pages too. The wording keeps its marks: **bold**, *italic*, [words](/page).

const md = globalThis.StoinMarkdown;
const marks = /\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\s]+\)/;

/** Whether a line has bold or a link to draw. A lone * or [ is wording. */
export const hasMarks = (text) => marks.test(text);

/** The line's parts (markdown-inline.js), or null when it is drawn as it is. */
export const marksIn = (text) => (hasMarks(text) ? md.parse(text, "inline") : null);

/** The words alone, for a title, an attribute, a menu option, or data. Leaves every backslash: it may be JSON's. */
export const plainWords = (text) => text.replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, "$1").replace(/\*\*([^*\n]+)\*\*/g, "$1");

/** A line already escaped for HTML, with its marks drawn. `links` is off inside a link or a button. */
export function marksHtml(text, links = true) {
  const nodes = marksIn(text);
  if (!nodes) return plainWords(text);
  const write = (node) => {
    if (node.type === "text") return node.value;
    if (node.type === "code") return `<code>${node.value}</code>`;
    const inner = node.children.map(write).join("");
    if (node.type === "strong") return `<strong>${inner}</strong>`;
    if (node.type === "emphasis") return `<em>${inner}</em>`;
    if (!links) return inner;
    const href = node.href.replace(/"/g, "&quot;");
    return `<a href="${href}"${/^https:/.test(node.href) ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
  };
  return nodes.map(write).join("");
}
