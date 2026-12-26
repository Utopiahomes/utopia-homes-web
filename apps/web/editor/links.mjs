import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Where a button or link written in the pages goes.
//
// Why (24 Dec 2026): "make this button go to the contact page", on a client's home page, was passed to
// the Stoin team 3 of 3, because its address is in the page's code. Before that the synth wrote /contact
// on the button and said it was done. site-content/links.json holds {"links": {wording key: address}}
// for the ones the owner changed; the button is known by its words' key. The editing copy lists every
// link whose words are one piece of wording, as a "link" setting the editor and the synth already know.
// Dropped: an address field beside each button in the wording files, which every page would have to read.

export const linksFile = "apps/web/src/site-content/links.json";
const linksPath = fileURLToPath(new URL("../src/site-content/links.json", import.meta.url));
export const linkItem = (key) => `goes.${key}`;
// The same rule as Stoin's editor (WEB_ADDRESS), and a phone number: a "Call us" button (26 Dec 2026).
// Stoin sends one only where this build says it takes it ("tel" in the manifest), so an older site never fails.
export const address = /^(?:https:\/\/[^\s<>"]{3,490}|mailto:[^\s<>"]{3,300}|tel:[+\d\s().-]{3,40}|\/(?!\/)[\w\-./#?=&]{0,300})$/;

export function movedLinks(path = linksPath) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
  return JSON.parse(text).links;
}

const escaped = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** An <a ...> tag with another address. A page of this site opens in place; another site in a new tab. */
export function pointTag(tag, href) {
  const bare = tag.replace(/\s(?:target|rel)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  const next = bare.replace(/(\shref\s*=\s*)(?:"[^"]*"|'[^']*')/i, (_, before) => `${before}"${escaped(href)}"`);
  return href.startsWith("https://") ? next.replace(/>$/, ' target="_blank" rel="noopener">') : next;
}

// Not a button an owner would send elsewhere: menu entries (they have their own list), an added page's
// own name, "skip to content", and an email address, phone number or name that is its own link.
const ownWay = /skipLink$|^navigation\.other\.|\.links\.|^pages\.pages\.|\.(?:email|phone|name|privacy|terms)$/;

/** The links of a finished editing page: [wording key, address, words], for each <a> with one piece of
 * wording in it. What React draws again in the browser is left out: a change here wouldn't stay. */
export function linksOn(html) {
  const found = [];
  const plain = html.replace(/<astro-island\b[\s\S]*?<\/astro-island>/g, "").replace(/<template\b[\s\S]*?<\/template>/g, "");
  for (const [, tag, inside] of plain.matchAll(/(<a\s(?:[^"'>]|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/a>/g)) {
    const href = tag.match(/\shref\s*=\s*"([^"]*)"/)?.[1];
    const words = [...inside.matchAll(/data-stoin-key="([^"]+)"[^>]*>([^<]*)</g)];
    if (href === undefined || words.length !== 1 || words[0][1].startsWith("SAMPLE") || words[0][1].startsWith("layout.") || ownWay.test(words[0][1])) continue;
    // A whole card that is a link, with its description inside: no one calls that a button.
    if (words[0][2].length > 60) continue;
    found.push([words[0][1], href, words[0][2].trim()]);
  }
  return found;
}

/** The editing page with the owner's saved addresses on its links. */
export function pointLinks(html, links) {
  if (!Object.keys(links).length) return html;
  return html.replace(/(<a\s(?:[^"'>]|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/a>/g, (whole, tag, inside) => {
    const keys = [...inside.matchAll(/data-stoin-key="([^"]+)"/g)].map((match) => match[1]);
    return keys.length === 1 && links[keys[0]] ? `${pointTag(tag, links[keys[0]])}${inside}</a>` : whole;
  });
}
