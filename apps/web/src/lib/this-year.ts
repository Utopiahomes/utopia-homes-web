/** The year after ©, or the last of a range, is never older than the year the site was built in.
 * Why (25 Dec 2026): "© 2026" is typed wording, so on 1 January it goes stale until somebody notices, and
 * "update the copyright year" was asked of the editor 6 times and failed 6 times the day before. The monthly
 * rebuild now carries it over. A later year the owner typed stays. The editing copy shows the words as
 * typed: Stoin's editor compares them with the file. */
export const thisYear = (words: string, now = new Date().getFullYear()) =>
  words.replace(/(©\s*(?:\d{4}\s*[-–—]\s*)?)(\d{4})(?!\d|\s*[-–—]\s*\d)/, (_, before: string, year: string) => `${before}${Math.max(Number(year), now)}`);
