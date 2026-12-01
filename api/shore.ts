// GET /api/shore: the ocean right now off the Wildwoods, for the home page's "In Wildwood now" line
// (Ray, 2026-12-01: "some kind of water temperature, sunset time, night/day element").
// NOAA's Cape May tide station (8536110) is the nearest that reports water temperature. Fetched
// here, not in the browser, so visitors never call NOAA themselves and the reading is shared: the
// CDN keeps it half an hour. A reading older than six hours is treated as no reading.

const STATION = "8536110";
const NOAA =
  `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?station=${STATION}` +
  "&product=water_temperature&date=latest&units=english&time_zone=gmt&format=json";
const STALE_MS = 6 * 60 * 60 * 1000;

type Reading = { water: number | null; at?: string };

function reply(body: Reading, seconds: number): Response {
  return Response.json(body, {
    headers: { "Cache-Control": `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=3600` },
  });
}

export async function GET(): Promise<Response> {
  try {
    const response = await fetch(NOAA, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`NOAA ${response.status}`);
    const data = (await response.json()) as { data?: { t?: string; v?: string }[] };
    const latest = data.data?.[0];
    const water = Number(latest?.v);
    const at = latest?.t ? Date.parse(`${latest.t.replace(" ", "T")}Z`) : NaN;
    if (!Number.isFinite(water) || !Number.isFinite(at) || Date.now() - at > STALE_MS) return reply({ water: null }, 300);
    return reply({ water: Math.round(water), at: new Date(at).toISOString() }, 1800);
  } catch {
    // The line simply leaves the water out; try again in five minutes.
    return reply({ water: null }, 300);
  }
}
