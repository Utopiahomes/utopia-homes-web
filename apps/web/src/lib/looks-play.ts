// A section's own colours and label size (lib/looks.ts says why). The site's security rules allow no style
// in the HTML, so each is set here as a CSS variable, which styles/looks.css reads.
export function applyLooks() {
  for (const [name, variable] of [["heading-color", "--look-heading"], ["words-color", "--look-words"], ["title-color", "--look-title"], ["label-color", "--look-label"]]) {
    for (const section of document.querySelectorAll<HTMLElement>(`[data-${name}]`)) {
      const colour = section.getAttribute(`data-${name}`) ?? "";
      if (/^#[0-9a-f]{6}$/i.test(colour)) section.style.setProperty(variable, colour);
    }
  }
  for (const section of document.querySelectorAll<HTMLElement>("[data-photo-width]")) {
    const share = Number(section.dataset.photoWidth);
    if (share >= 20 && share <= 75) section.style.setProperty("--photo-share", `${share}%`);
  }
  for (const section of document.querySelectorAll<HTMLElement>("[data-label-size]")) {
    const size = Number(section.dataset.labelSize);
    if (size >= 10 && size <= 160) section.style.setProperty("--look-label-size", `${size}px`);
  }
}
