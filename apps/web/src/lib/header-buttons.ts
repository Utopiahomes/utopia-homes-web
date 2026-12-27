import type { HeaderButton, HeaderButtons } from "@/components/SiteHeader";
import { sizeClassOf } from "@/lib/edit/wording";
import { stripMarkers } from "../../editor/markers.mjs";
import { plainWords } from "../../editor/marks.mjs";
import links from "../site-content/links.json";
import { content } from "./content";
import { isOff } from "./phone";

// The button at the right of the menu, as the owner set it (navigation.json "header"). The browser draws
// the header again, so a taken-off, resized or re-pointed button has to be in what it is given: cutting or
// changing the finished page (editor/hidden.mjs) wouldn't last. The editing copy isn't drawn again, and
// keeps the marks the editor needs; its links are pointed by editor/links.mjs.
const editMode = import.meta.env.PUBLIC_EDIT_MODE === "1";
const moved = links.links as Record<string, string>;

const button = (name: "button" | "designButton"): HeaderButton => {
  const key = `navigation.header.${name}`;
  const label = content.navigation.header[name];
  if (editMode) return { label };
  if (isOff(key)) return null;
  return { label: plainWords(stripMarkers(label)).replace(/\s*\n\s*/g, " "), href: moved[key], className: sizeClassOf(key) };
};

export const headerButtons: HeaderButtons = { site: button("button"), design: button("designButton") };
