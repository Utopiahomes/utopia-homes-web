import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../api/mcp.js";
import { clearSiteCache } from "../api/_lib/mcp.js";

// The site's app for AI assistants (/mcp). Ray, 2026-12-01: guests ask ChatGPT or Claude about
// the homes and dates; the app answers from the site and links to a checkout with their dates.

const site = {
  name: "Utopia Homes",
  description: "Vacation homes in the Wildwoods.",
  facts: ["Book direct"],
  contact: ["Website: https://www.utopiahomes.com"],
  pages: [
    { url: "https://www.utopiahomes.com/", path: "/", title: "Home", text: "# Utopia Homes\n\nBig beach houses for big groups." },
    { url: "https://www.utopiahomes.com/faq", path: "/faq", title: "Questions", description: "Booking, dogs, pools", text: "## Are dogs allowed?\n\nYes. Up to 2 dogs at most homes, no pet fee.\n\n## Is there a pool?\n\nTwo homes have heated pools." },
  ],
};

function call(body: unknown, method = "POST") {
  return POST(new Request("https://www.utopiahomes.com/api/mcp", { method, headers: { "content-type": "application/json" }, body: method === "POST" ? JSON.stringify(body) : undefined }));
}

async function tool(name: string, args: Record<string, unknown> = {}) {
  const response = await call({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name, arguments: args } });
  expect(response.status).toBe(200);
  return (await response.json()).result as { content: { text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
}

beforeEach(() => {
  clearSiteCache();
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    expect(String(url)).toBe("https://www.utopiahomes.com/agent/site.json");
    return new Response(JSON.stringify(site), { headers: { "content-type": "application/json" } });
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("site app (/mcp)", () => {
  it("introduces itself and lists read-only tools", async () => {
    const init = await (await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } } })).json();
    expect(init.result.protocolVersion).toBe("2025-06-18");
    expect(init.result.serverInfo.title).toBe("Utopia Homes");
    expect(init.result.instructions).toContain("Utopia Homes");
    const list = await (await call({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
    const names = list.result.tools.map((t: { name: string }) => t.name);
    expect(names).toEqual(["about_business", "search_site", "read_page", "list_homes", "check_dates"]);
    expect(list.result.tools.every((t: { annotations: { readOnlyHint: boolean } }) => t.annotations.readOnlyHint)).toBe(true);
  });

  it("answers notifications with 202 and refuses GET", async () => {
    expect((await call({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    expect((await call(null, "GET")).status).toBe(405);
  });

  it("shows people a page with the address and how to add it", async () => {
    const response = await POST(new Request("https://www.utopiahomes.com/mcp", { method: "GET", headers: { accept: "text/html,application/xhtml+xml" } }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain('value="https://www.utopiahomes.com/mcp"');
    expect(html).toContain("Add custom connector");
    expect(html).toContain("Add custom MCP server");
    expect(html).toContain("Check dates at a home");
    expect(html).toContain("claude mcp add --transport http utopia-homes https://www.utopiahomes.com/mcp");
  });

  it("searches and reads the site's pages", async () => {
    const hit = await tool("search_site", { query: "are dogs allowed?" });
    expect(hit.content[0].text).toContain("https://www.utopiahomes.com/faq");
    expect(hit.content[0].text).toContain("no pet fee");
    const page = await tool("read_page", { page: "/faq" });
    expect(page.content[0].text).toContain("heated pools");
    const missing = await tool("read_page", { page: "/nope" });
    expect(missing.isError).toBe(true);
  });

  it("lists the homes from the approved records", async () => {
    const result = await tool("list_homes");
    const homes = result.structuredContent?.homes as { name: string; sleeps: number; page: string }[];
    expect(homes.map((home) => home.name)).toContain("The Shamrock");
    expect(homes.find((home) => home.name === "The Shamrock")?.sleeps).toBe(32);
  });

  it("checks dates and links to checkout with them filled in", async () => {
    const result = await tool("check_dates", { home: "shamrock", check_in: "2099-07-03", check_out: "2099-07-10", guests: 18 });
    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toMatchObject({ home: "The Shamrock", nights: 7, fits: true, live_price_known: false });
    expect(result.structuredContent?.checkout_link).toContain("arrival=2099-07-03");
    expect(result.structuredContent?.price_and_availability_page).toBe("https://www.utopiahomes.com/stays/the-shamrock?arrival=2099-07-03&departure=2099-07-10&guests=18#book");
  });

  it("says when a group is too big or the dates are wrong", async () => {
    const big = await tool("check_dates", { home: "Buttercup Beauty", check_in: "2099-07-03", check_out: "2099-07-10", guests: 30 });
    expect(big.structuredContent).toMatchObject({ fits: false, checkout_link: null });
    const backwards = await tool("check_dates", { home: "The Shamrock", check_in: "2099-07-10", check_out: "2099-07-03", guests: 4 });
    expect(backwards.isError).toBe(true);
    expect(backwards.content[0].text).toContain("after check-in");
  });
});
