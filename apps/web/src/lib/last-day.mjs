// A section's last day on the website, and the banner's (from the starter, 26 Dec 2026).
//
// Why: old offers, events and closing notices stayed up after their date on 14 of the businesses'
// websites the skill runs read in three days, and assistants repeated them to customers as current.
// The owner may give a section a last day (layout.json "until"); the build leaves the section out from
// the day after, in the site's own time zone, and Stoin's site runner rebuilds the site that night.
// Dropped: hiding it with a script in the visitor's browser, because search engines and assistants
// read the page's HTML and would still quote the old offer.

/** Today on the site's own calendar, as "2027-01-03". */
export function today(now = new Date(), timeZone = "America/New_York") {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type) => parts.find((each) => each.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Whether a value is a real day like "2027-01-03" ("2027-02-30" isn't). */
export function isDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

/** The sections whose last day is over. The last day itself still shows. */
export function ended(until, day = today()) {
  return Object.entries(until ?? {}).flatMap(([section, last]) => (last < day ? [section] : []));
}

/** Whether the banner's last day (site.json noticeUntil) is over. "none" or nothing: it never is. */
export function bannerOver(until, day = today()) {
  return isDay(until ?? "") && ended({ banner: until }, day).length > 0;
}
