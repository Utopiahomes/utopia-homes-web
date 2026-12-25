import { stripMarkers } from "../../editor/markers.mjs";
import hidden from "../site-content/hidden.json";
import { content } from "./content";

// The business's phone number, in the footer (also what search engines read) and on the Contact page.
// It was typed into the code, so "take the phone number out of the footer" had nothing to work on and a new
// number needed the Stoin team (2026-12-25, asked of the live editor, 0 of 2). Two wordings, not one: taking
// it out of the footer must not empty the Contact page's sentence. Stoin's editor changes both for a new number.
export const callLink = (label: string) => {
  const digits = stripMarkers(label).replace(/[^\d+]/g, "");
  return `tel:${digits.startsWith("+") ? digits : `+${digits.length === 10 ? "1" : ""}${digits}`}`;
};
export const phoneNumber = callLink(content.navigation.footer.phone).slice(4);
/** Taken off by the owner: the words around it go too. The editing copy keeps them, to be put back. */
export const isOff = (key: string) => import.meta.env.PUBLIC_EDIT_MODE !== "1" && (hidden.keys as string[]).includes(key);
