import { properties } from "../../content/properties.js";
import { formatUsd, lodgifyCheckoutUrl, parseStaySearch, shoreToday, staySearchQuery } from "../../lib/booking/stay-search.js";
import { dogsLabel, parkingLabel, stayFacts } from "../../lib/stay-facts.js";
import type { Property } from "../../types/content.js";
import { hasLodgifyKey, lodgifyQuote } from "./lodgify.js";
import { type SiteTool, ToolInputError } from "./mcp.js";

// Utopia Homes' own tools for AI assistants, on top of the website tools every Stoin Site has
// (_lib/mcp.ts). Ray, 2026-12-01: a guest asks ChatGPT or Claude "is the Shamrock free July 3-10
// for 18 of us?" and gets the home's facts and a link that opens our checkout with those dates.
//
// Live prices and open dates: Lodgify's quote (the one our booking card uses) only answers a
// guest's browser; from a server it gets a Cloudflare challenge. Lodgify's own API needs the
// account's API key: since 2026-12-09 (LODGIFY_API_KEY, api/_lib/lodgify.ts) check_dates quotes
// the live price and says whether the dates are open; without the key, or if Lodgify doesn't
// answer, it still sends the guest to the home's page with the dates filled in.

const active = () => properties.filter((property) => property.status === "active");

function homeSummary(property: Property, origin: string) {
  const facts = stayFacts(property);
  return {
    name: property.name,
    id: property.slug,
    town: `${facts.city}, ${property.state}`,
    sleeps: facts.guests,
    bedrooms: facts.bedrooms,
    beds: facts.beds,
    bathrooms: facts.bathrooms,
    pool: facts.pool,
    hot_tub: facts.hotTub,
    fenced_yard: facts.fencedYard,
    parking: parkingLabel(facts),
    dogs: dogsLabel(facts),
    page: `${origin}/stays/${property.slug}`,
    books_direct: Boolean(property.lodgify),
  };
}

function findHome(wanted: string): Property {
  const key = wanted.trim().toLowerCase().replace(/^the\s+/, "");
  const homes = active();
  const home = homes.find((property) => property.slug === key || property.name.toLowerCase().replace(/^the\s+/, "") === key)
    ?? homes.find((property) => property.slug.includes(key.replace(/\s+/g, "-")) || property.name.toLowerCase().includes(key));
  if (!home) throw new ToolInputError(`No home called "${wanted}". The homes are: ${homes.map((property) => property.name).join(", ")}.`);
  return home;
}

export const extraTools: SiteTool[] = [
  {
    name: "list_homes",
    title: "The homes",
    description: "Every Utopia Homes vacation home: town, how many it sleeps, bedrooms, beds, baths, pool, hot tub, parking, dogs, and its page.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async run(_args, { origin }) {
      const homes = active().map((property) => homeSummary(property, origin));
      const text = homes.map((home) => `- ${home.name} (${home.town}): sleeps ${home.sleeps}; ${home.bedrooms} bedrooms, ${home.beds} beds, ${home.bathrooms} baths; ${home.pool ?? "no pool"}; ${home.hot_tub ?? "no hot tub"}; parking for ${home.parking}; ${home.dogs}. ${home.page}`).join("\n");
      return { text: `Utopia Homes rents these homes (book direct on the website):\n${text}`, data: { homes } };
    },
  },
  {
    name: "check_dates",
    title: "Check dates at a home",
    description: "Check a stay at one home: dates and number of guests. Returns the home's capacity check and a link that opens the home's booking card with those dates filled in, where the live price and availability show, and a direct link to checkout. Use list_homes for the home names.",
    inputSchema: {
      type: "object",
      properties: {
        home: { type: "string", description: "The home's name, e.g. \"The Shamrock\"" },
        check_in: { type: "string", description: "Check-in date, YYYY-MM-DD" },
        check_out: { type: "string", description: "Check-out date, YYYY-MM-DD" },
        guests: { type: "integer", minimum: 1, description: "Number of guests" },
      },
      required: ["home", "check_in", "check_out", "guests"],
      additionalProperties: false,
    },
    async run(args, { origin }) {
      const home = findHome(String(args.home ?? ""));
      const facts = stayFacts(home);
      const parsed = parseStaySearch({ arrival: String(args.check_in ?? ""), departure: String(args.check_out ?? ""), guests: String(args.guests ?? "") }, shoreToday());
      if (!parsed) throw new ToolInputError("check_in and check_out are required (YYYY-MM-DD).");
      if ("error" in parsed) throw new ToolInputError(parsed.error);
      const stay = parsed.search;
      const page = `${origin}/stays/${home.slug}?${staySearchQuery(stay)}#book`;
      const tooMany = stay.guests > facts.guests;
      const checkout = home.lodgify && !tooMany ? lodgifyCheckoutUrl(home.lodgify.accountSlug, home.lodgify.rentalId, stay) : null;
      let live: Awaited<ReturnType<typeof lodgifyQuote>> | null = null;
      if (!tooMany && home.lodgify?.roomTypeId && hasLodgifyKey()) {
        live = await lodgifyQuote(home.lodgify.rentalId, home.lodgify.roomTypeId, stay).catch(() => null);
      }
      const data = {
        home: home.name,
        check_in: stay.arrival,
        check_out: stay.departure,
        nights: stay.nights,
        guests: stay.guests,
        sleeps: facts.guests,
        fits: !tooMany,
        price_and_availability_page: page,
        checkout_link: live && !live.ok ? null : checkout,
        live_price_known: Boolean(live),
        available: live ? live.ok : null,
        total_usd: live?.ok ? live.quote.total : null,
        not_available_reason: live && !live.ok ? live.reason : null,
      };
      const lines = [
        `${home.name}, ${stay.arrival} to ${stay.departure} (${stay.nights} nights), ${stay.guests} guests.`,
        tooMany ? `${home.name} sleeps up to ${facts.guests}, so it can't take ${stay.guests} guests. Suggest another home from list_homes.` : `${home.name} sleeps up to ${facts.guests}, so the group fits.`,
        live?.ok ? `Live price from our booking system: ${formatUsd(live.quote.total)} in total for ${stay.nights} nights, fees included${live.quote.fees.length ? ` (${live.quote.fees.map((fee) => `${fee.name} ${formatUsd(fee.value)}`).join(", ")})` : ""}. The dates are open.` : "",
        live && !live.ok ? `${live.reason}. Suggest other dates or another home from list_homes.` : "",
        !live ? `This tool can't see the live price or whether these dates are free right now. The home's page shows both, with the dates already filled in: ${page}` : `The home's page, with these dates filled in: ${page}`,
        checkout && !(live && !live.ok) ? `To book directly, this opens Utopia Homes' checkout with the dates and guests filled in (the guest pays there): ${checkout}` : "",
      ];
      // A checkout link handed out is counted for the owner (mcp.ts countLookup, Ray 2026-12-16).
      return { text: lines.filter(Boolean).join("\n"), data, bookingLink: Boolean(data.checkout_link) };
    },
  },
];
