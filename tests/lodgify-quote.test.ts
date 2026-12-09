import { describe, expect, it } from "vitest";

import { readApiQuote } from "../api/_lib/lodgify.js";

// Ray, 2026-12-09 (Stoin part 3): Lyra's stage card shows the live price from Lodgify's own API.
// The shapes are the ones Lodgify answered on 2026-12-09 (The Shamrock, June 2027).
describe("Lodgify's own quote", () => {
  it("reads the total, the nights and the cleaning fee", () => {
    const body = [{
      total_including_vat: 5871,
      room_types: [{ price_types: [
        { type: 0, subtotal: 5521, prices: [{ description: "Room rate", amount: 5521 }] },
        { type: 1, subtotal: 0, prices: [] },
        { type: 2, subtotal: 350, prices: [{ description: "Cleaning fee", amount: 350 }] },
        { type: 4, subtotal: 0, prices: [] },
      ] }],
    }];
    const result = readApiQuote(200, body, 5);
    expect(result).toEqual({ ok: true, quote: { nights: 5, nightly: 1104, rentalTotal: 5521, discounts: [], fees: [{ name: "Cleaning fee", value: 350 }], taxes: 0, total: 5871 } });
  });

  it("says booked dates aren't open, in plain words", () => {
    expect(readApiQuote(400, { message: "Period is marked as general unavailable", code: 666 }, 7)).toEqual({ ok: false, reason: "Those dates aren't open" });
    expect(readApiQuote(400, { message: "Minimum stay is 3 nights." }, 2)).toEqual({ ok: false, reason: "Minimum stay is 3 nights" });
  });
});
