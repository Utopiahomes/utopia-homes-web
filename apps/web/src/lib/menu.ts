// The site's menu and footer links (lists.json "menu" and "footer"; Ray, 2026-11-27: "add
// everything. I want full features"). Both are ordered lists the owner or Lucy changes in Stoin's
// editor: the order is the list, and a link not in it is hidden. The choices are the site's own
// pages plus every page the owner added (pages.json), whose ids are "p<index>" so they never change
// when a page's address does. Copied from the AK Development site.
import { content } from "./content";
import { stripMarkers } from "../../editor/markers.mjs";

const editMode = import.meta.env.PUBLIC_EDIT_MODE === "1";

type Link = { id: string; href: string; label: string; title: string };

// The names are the owner's (navigation.json); the pages and their addresses are the site's.
const names = content.navigation.header.links;
const fixed: Link[] = [
  { id: "stays", href: "/stays", label: names.stays },
  { id: "destinations", href: "/destinations/wildwood-new-jersey", label: names.destinations },
  { id: "owners", href: "/list-your-home", label: names.owners },
  { id: "design", href: "/design", label: names.design },
  { id: "about", href: "/about", label: names.about },
].map((link) => ({ ...link, title: stripMarkers(link.label) }));
const owned: (Link & { status: string })[] = content.pages.pages.map((page, index) => {
  const status = stripMarkers(page.status);
  return {
    id: `p${index}`,
    href: `/${stripMarkers(page.slug)}`,
    label: page.title,
    title: `${stripMarkers(page.title)}${status === "live" ? "" : status === "draft" ? " (draft)" : " (removed)"}`,
    status,
  };
});

// Links to anywhere else: another website, an email address, a phone number, a part of a page. "Add a link
// to our Airbnb page in the menu" went to the Stoin team, 2 of 2 (26 Dec 2026): the choices were the site's
// own pages only. A few blank ones wait in navigation.json "other"; Stoin fills one and puts it in the list,
// as it does a new row of any list ("spare", "rows"). One without an address is never on the website.
const otherRows = content.navigation.other ?? [];
const others = otherRows.map((row, index) => {
  const href = stripMarkers(row.link);
  return { id: `r${index}`, href: href || "#", label: row.label, title: stripMarkers(row.label), ready: href !== "" };
});

/** Links this build can show: the site's pages, live added pages, and drafts in the editing copy. */
const built: Link[] = [...fixed, ...owned.filter((page) => page.status === "live" || (editMode && page.status === "draft")), ...others.filter((link) => link.ready || editMode)];

export type MenuList = "menu" | "footer";

/** The wording a menu link's name comes from, for its size, bold and colour (text-sizes.json). */
export const menuNameKey = (id: string) => (/^p\d+$/.test(id) ? `pages.pages.${id.slice(1)}.title` : /^r\d+$/.test(id) ? `navigation.other.${id.slice(1)}.label` : `navigation.header.links.${id}`);

/** The links in the list's order. In the editing copy the others follow, hidden, so the editor can
 * show a new order or a link shown again straight away (editor/bridge.js). */
export function menuLinks(list: MenuList) {
  const ids = content.lists[list] as string[];
  const shown = ids.map((id) => built.find((link) => link.id === id)).filter((link): link is Link => Boolean(link));
  const rest = editMode ? built.filter((link) => !ids.includes(link.id)) : [];
  return [...shown.map((link) => ({ ...link, hidden: false })), ...rest.map((link) => ({ ...link, hidden: true }))];
}

/** What the editor's manifest says about the list. Every page is a choice (removed ones too), so a
 * saved list always holds known ids. "href" and "name" (the wording its name comes from) are for the
 * editor's All pages view, which draws the menu from them (Ray, 2026-12-28). */
export function menuMeta(list: MenuList, label: string) {
  const choices = [
    ...[...fixed, ...owned].map(({ id, title, href }) => ({ id, title, href, name: menuNameKey(id) })),
    ...others.map(({ id, title, ready }) => ({ id, title: ready ? title : "A new link", name: menuNameKey(id), ...(ready ? {} : { spare: true }) })),
  ];
  return editMode
    ? JSON.stringify({ list, label, min: list === "menu" ? 1 : 0, max: choices.length, choices, ...(others.length ? { rows: "navigation.other" } : {}) })
    : "";
}
