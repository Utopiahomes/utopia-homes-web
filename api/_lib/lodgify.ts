import type { QuoteResult, StaySearch } from "../../lib/booking/stay-search.js";

// Lodgify's own API, with the account's key (Vercel env LODGIFY_API_KEY; never sent to a browser).
// Ray, 2026-12-09 (Stoin part 3): Lyra's stage card and the AI-assistant tools quote live prices.
// The checkout quote the booking card uses answers only a guest's browser (a server gets a
// Cloudflare challenge); this one answers servers. Checked by hand 2026-12-09: The Shamrock,
// 5 nights in June 2027 for 12 = $5,871 including the $350 cleaning fee; booked dates answer 400
// "Period is marked as general unavailable".

const API = "https://api.lodgify.com/v2";

type PriceLine = { description?: unknown; amount?: unknown };
type PriceType = { type?: unknown; description?: unknown; subtotal?: unknown; prices?: PriceLine[] };

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function hasLodgifyKey(): boolean {
  return Boolean(process.env.LODGIFY_API_KEY);
}

/** Lodgify's v2 quote, in the same shape as the booking card's (readQuote). */
export function readApiQuote(status: number, body: unknown, nights: number): QuoteResult {
  if (status === 200 && Array.isArray(body) && body[0]) {
    const quote = body[0] as { total_including_vat?: unknown; room_types?: { price_types?: PriceType[] }[] };
    const total = num(quote.total_including_vat);
    const types = quote.room_types?.[0]?.price_types ?? [];
    const of = (kind: number) => types.filter((entry) => entry.type === kind);
    const rentalTotal = of(0).reduce((sum, entry) => sum + num(entry.subtotal), 0);
    if (total > 0) {
      return {
        ok: true,
        quote: {
          nights,
          nightly: nights ? Math.round(rentalTotal / nights) : 0,
          rentalTotal,
          discounts: of(1).flatMap((entry) => entry.prices ?? []).filter((line) => num(line.amount) !== 0)
            .map((line) => ({ name: String(line.description ?? "Discount"), value: -Math.abs(num(line.amount)) })),
          fees: of(2).flatMap((entry) => entry.prices ?? []).filter((line) => num(line.amount) > 0)
            .map((line) => ({ name: String(line.description ?? "Fee"), value: num(line.amount) })),
          taxes: of(4).reduce((sum, entry) => sum + num(entry.subtotal), 0),
          total,
        },
      };
    }
  }
  const message = body && typeof body === "object" && !Array.isArray(body) ? (body as { message?: unknown }).message : undefined;
  const reason = typeof message === "string" && /unavailable|booked/iu.test(message)
    ? "Those dates aren't open"
    : typeof message === "string" && message.trim() ? message.trim().replace(/\.$/u, "") : "Not available for those dates";
  return { ok: false, reason };
}

export async function lodgifyQuote(propertyId: string, roomTypeId: string, stay: StaySearch): Promise<QuoteResult> {
  const key = process.env.LODGIFY_API_KEY;
  if (!key) throw new Error("LODGIFY_API_KEY is not set");
  const query = new URLSearchParams({
    arrival: stay.arrival,
    departure: stay.departure,
    "roomTypes[0].Id": roomTypeId,
    "roomTypes[0].People": String(stay.guests),
  });
  const response = await fetch(`${API}/quote/${encodeURIComponent(propertyId)}?${query.toString()}`, {
    headers: { "X-ApiKey": key, Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (response.status >= 500 || response.status === 401 || response.status === 403) throw new Error(`Lodgify quote ${response.status}`);
  return readApiQuote(response.status, await response.json().catch(() => null), stay.nights);
}
