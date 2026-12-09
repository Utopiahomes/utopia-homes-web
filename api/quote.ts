import { properties } from "../content/properties.js";
import { lodgifyCheckoutUrl, parseStaySearch, shoreToday, staySearchQuery } from "../lib/booking/stay-search.js";
import { stayFacts } from "../lib/stay-facts.js";
import { lodgifyQuote } from "./_lib/lodgify.js";

// GET /api/quote?home=<slug>&arrival=YYYY-MM-DD&departure=YYYY-MM-DD&guests=N: the live price of
// a stay at one home, from Lodgify's own API (api/_lib/lodgify.ts). Ray, 2026-12-09 (Stoin part 3):
// Lyra shows a home for the visitor's dates on the stage beside her panel (public/blocks/
// lyra-stage.js), and the card asks here; the number comes from Lodgify, never from Lyra.
// Read-only: it books, holds and charges nothing. The CDN keeps each answer five minutes.

function reply(body: Record<string, unknown>, status = 200, seconds = 300): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=600` },
  });
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const home = properties.find((property) => property.status === "active" && property.slug === url.searchParams.get("home"));
  if (!home?.lodgify?.roomTypeId) return reply({ ok: false, reason: "No such home" }, 404, 3600);
  const parsed = parseStaySearch({
    arrival: url.searchParams.get("arrival") ?? undefined,
    departure: url.searchParams.get("departure") ?? undefined,
    guests: url.searchParams.get("guests") ?? undefined,
  }, shoreToday());
  if (!parsed || "error" in parsed) return reply({ ok: false, reason: parsed ? parsed.error : "Dates are needed" }, 400, 3600);
  const stay = parsed.search;
  const sleeps = stayFacts(home).guests;
  const page = `/stays/${home.slug}?${staySearchQuery(stay)}#book`;
  const base = { home: home.slug, name: home.name, arrival: stay.arrival, departure: stay.departure, nights: stay.nights, guests: stay.guests, page };
  if (stay.guests > sleeps) return reply({ ...base, ok: false, reason: `${home.name} sleeps up to ${sleeps}` });
  try {
    const result = await lodgifyQuote(home.lodgify.rentalId, home.lodgify.roomTypeId, stay);
    if (!result.ok) return reply({ ...base, ok: false, reason: result.reason });
    return reply({ ...base, ok: true, quote: result.quote, checkout: lodgifyCheckoutUrl(home.lodgify.accountSlug, home.lodgify.rentalId, stay) });
  } catch {
    // The card then sends the visitor to the home's own booking card, which checks in their browser.
    return reply({ ...base, ok: false, reason: "The live price couldn't be checked just now" }, 503, 30);
  }
}
