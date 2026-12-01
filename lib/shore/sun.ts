// Sunrise and sunset for the Wildwoods, worked out in the browser (no service to call). The
// standard sunrise equation (NOAA's simplified form), good to about a minute, which is plenty for
// "Sunset 4:33 PM". Ray, 2026-12-01: "some kind of water temperature, sunset time, night/day element".

export const WILDWOODS = { lat: 38.9918, lng: -74.8149, timeZone: "America/New_York" } as const;

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440587.5;
const J2000 = 2451545;

/** Sunrise and sunset (ms) for the solar day numbered n (days since J2000), or null near the poles. */
function riseSet(n: number, lat: number, lng: number): { rise: number; set: number } | null {
  const meanSolar = n - lng / 360;
  const m = (357.5291 + 0.98560028 * meanSolar) % 360;
  const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD);
  const lambda = (m + c + 180 + 102.9372) % 360;
  const transit = J2000 + meanSolar + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosHour = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
  if (cosHour < -1 || cosHour > 1) return null;
  const half = Math.acos(cosHour) / RAD / 360;
  return { rise: (transit - half - J1970) * DAY_MS, set: (transit + half - J1970) * DAY_MS };
}

export type Sky = "dawn" | "day" | "dusk" | "night";

export interface SunNow {
  sky: Sky;
  /** The next sunrise and sunset after `now`. */
  nextRise: number;
  nextSet: number;
}

/** Where the sun is for the Wildwoods at `now`: the sky's look and the next sunrise and sunset. */
export function sunNow(now = Date.now(), place: { lat: number; lng: number } = WILDWOODS): SunNow {
  const n = Math.ceil(now / DAY_MS + J1970 - J2000 + 0.0008);
  const events: { at: number; kind: "rise" | "set" }[] = [];
  for (const day of [n - 1, n, n + 1, n + 2]) {
    const times = riseSet(day, place.lat, place.lng);
    if (times) events.push({ at: times.rise, kind: "rise" }, { at: times.set, kind: "set" });
  }
  events.sort((a, b) => a.at - b.at);
  const lastRise = Math.max(...events.filter((e) => e.kind === "rise" && e.at <= now).map((e) => e.at));
  const lastSet = Math.max(...events.filter((e) => e.kind === "set" && e.at <= now).map((e) => e.at));
  const nextRise = events.find((e) => e.kind === "rise" && e.at > now)?.at ?? now;
  const nextSet = events.find((e) => e.kind === "set" && e.at > now)?.at ?? now;
  const min = 60_000;
  // Golden light from 45 minutes before sunset to 25 after; dawn from 30 minutes before sunrise to 30 after.
  let sky: Sky;
  if (nextSet - now <= 45 * min && lastRise > lastSet) sky = "dusk";
  else if (now - lastSet <= 25 * min && lastSet > lastRise) sky = "dusk";
  else if (nextRise - now <= 30 * min && lastSet > lastRise) sky = "dawn";
  else if (now - lastRise <= 30 * min && lastRise > lastSet) sky = "dawn";
  else sky = lastRise > lastSet ? "day" : "night";
  return { sky, nextRise, nextSet };
}

/** "4:33 PM" in the Wildwoods' own time zone. */
export function shoreTime(ms: number): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: WILDWOODS.timeZone }).format(ms);
}
