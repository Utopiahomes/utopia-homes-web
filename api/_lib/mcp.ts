// The site's app for AI assistants: a small MCP server at /mcp (Model Context Protocol, the
// standard ChatGPT, Claude and other assistants use to connect to outside tools).
//
// Why (Ray, 2026-12-01): we want Stoin Sites to work inside ChatGPT and Claude, which WordPress and
// Wix sites can't. A guest connects the site in their assistant and asks it anything; the assistant
// answers from the business's own pages instead of guessing. Sites with bookings add tools for
// their own business in site-tools.ts (Utopia Homes: the homes, and dates with a booking link).
//
// Everything here is read-only and public: the tools only read what the website already publishes
// (the build writes it to /agent/site.json), so there is no sign-in. No sessions are kept: every
// request stands alone, which the protocol allows ("stateless" Streamable HTTP, JSON replies).
// Shared by every Stoin Site; keep this file the same in the starter and in each site.

export interface SitePage {
  url: string;
  path: string;
  title: string;
  description?: string;
  text: string;
}

export interface SiteData {
  name: string;
  description?: string;
  facts: string[];
  contact: string[];
  pages: SitePage[];
}

export interface ToolContext {
  origin: string;
  site: SiteData;
  request: Request;
}

export interface ToolResult {
  text: string;
  data?: Record<string, unknown>;
  // The answer handed the person a booking or checkout link (counted for the owner).
  bookingLink?: boolean;
}

export interface SiteTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run(args: Record<string, unknown>, context: ToolContext): Promise<ToolResult>;
}

export class ToolInputError extends Error {}

// ---- Counting, for the owner -------------------------------------------------------------------
// Ray, 2026-12-16: the app is included with the site, not metered; Stoin counts each tool call and
// shows the owner what it did ("showing the data for what we provide ... helps the win"), with a
// fair-use limit per site so a scraper can't run up costs. Only the tool's name is sent, never
// what was asked. Stoin knows the site by the address it is served from. Any failure counts as
// allowed: a hiccup at Stoin never stops the site's app.
const stoinApi = (process.env.PUBLIC_STOIN_API_URL ?? "https://utopia-studio-api.onrender.com").replace(/\/$/, "");
const COUNT_WAIT_MS = 1500;

async function countLookup(origin: string, tool: string, extra: Record<string, unknown> = {}): Promise<boolean> {
  try {
    const response = await fetch(`${stoinApi}/api/studio/site/assistant-lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Site-Origin": origin },
      body: JSON.stringify({ tool, ...extra }),
      signal: AbortSignal.timeout(COUNT_WAIT_MS),
    });
    if (!response.ok) return true;
    const answer = (await response.json()) as { allowed?: boolean };
    return answer.allowed !== false;
  } catch {
    return true;
  }
}

/** "Utopia Homes'" and "AK Development's". */
export const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_REQUEST_BYTES = 65_536;
const SITE_CACHE_MS = 5 * 60_000;
const PAGE_TEXT_LIMIT = 15_000;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id",
  "Access-Control-Max-Age": "86400",
};

// ---- The site's own words -----------------------------------------------------------------------

const siteCache = new Map<string, { at: number; site: SiteData }>();

export async function loadSite(origin: string): Promise<SiteData> {
  const cached = siteCache.get(origin);
  if (cached && Date.now() - cached.at < SITE_CACHE_MS) return cached.site;
  const response = await fetch(`${origin}/agent/site.json`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`site.json ${response.status}`);
  const raw = (await response.json()) as Partial<SiteData>;
  const site: SiteData = {
    name: typeof raw.name === "string" && raw.name ? raw.name : new URL(origin).hostname,
    description: typeof raw.description === "string" ? raw.description : undefined,
    facts: Array.isArray(raw.facts) ? raw.facts.filter((fact): fact is string => typeof fact === "string") : [],
    contact: Array.isArray(raw.contact) ? raw.contact.filter((line): line is string => typeof line === "string") : [],
    pages: Array.isArray(raw.pages) ? raw.pages.filter((page) => page && typeof page.url === "string" && typeof page.text === "string") : [],
  };
  siteCache.set(origin, { at: Date.now(), site });
  return site;
}

export function clearSiteCache() {
  siteCache.clear();
}

const STOP = new Set("a an and are as at be by can do does for from has have how i in is it me my of on or our the their there this to us we what when where which who why will with you your".split(" "));

function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length > 1 && !STOP.has(word));
}

function count(haystack: string, word: string): number {
  let found = 0;
  for (let at = haystack.indexOf(word); at !== -1; at = haystack.indexOf(word, at + word.length)) found += 1;
  return found;
}

/** The passage of a page that best matches the question, about `size` characters long. */
function bestPassage(text: string, terms: string[], size = 1200): string {
  const blocks = text.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  if (blocks.length === 0) return "";
  let best = 0;
  let bestScore = -1;
  blocks.forEach((block, index) => {
    const lower = block.toLowerCase();
    const score = terms.reduce((sum, term) => sum + Math.min(count(lower, term), 3), 0);
    if (score > bestScore) [best, bestScore] = [index, score];
  });
  // Take the best block and what follows it (a heading's answer is usually the next paragraph).
  let passage = "";
  for (let index = Math.max(0, best - (blocks[best].startsWith("#") ? 0 : 1)); index < blocks.length && passage.length < size; index += 1) {
    passage += (passage ? "\n\n" : "") + blocks[index];
  }
  return passage.length > size + 200 ? `${passage.slice(0, size)}…` : passage;
}

export function searchSite(site: SiteData, query: string, limit = 3) {
  const terms = [...new Set(words(query))];
  if (terms.length === 0) return [];
  return site.pages
    .map((page) => {
      const title = page.title.toLowerCase();
      const description = (page.description ?? "").toLowerCase();
      const text = page.text.toLowerCase();
      const matched = terms.filter((term) => title.includes(term) || description.includes(term) || text.includes(term));
      const score = terms.reduce((sum, term) => sum + count(title, term) * 6 + count(description, term) * 3 + Math.min(count(text, term), 8), 0) * (matched.length / terms.length);
      return { page, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ page }) => ({ title: page.title, url: page.url, passage: bestPassage(page.text, terms) }));
}

function findPage(site: SiteData, origin: string, wanted: string): SitePage | undefined {
  let path = wanted.trim();
  try {
    path = new URL(path, origin).pathname;
  } catch {
    // Not a URL: treat it as a path or a page title below.
  }
  const clean = (value: string) => (value.replace(/\/+$/, "").replace(/\.md$/, "").replace(/^\/index$/, "") || "/").toLowerCase();
  const target = clean(path.startsWith("/") ? path : `/${path}`);
  return site.pages.find((page) => clean(page.path) === target) ?? site.pages.find((page) => page.title.toLowerCase() === wanted.trim().toLowerCase());
}

function text(value: unknown, name: string, max = 500): string {
  if (typeof value !== "string" || !value.trim()) throw new ToolInputError(`${name} is required.`);
  return value.trim().slice(0, max);
}

const siteTools: SiteTool[] = [
  {
    name: "about_business",
    title: "About the business",
    description: "What this business is, its key facts, how to contact it, and every page on its website. Start here.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async run(_args, { site }) {
      const pages = site.pages.map((page) => ({ title: page.title, url: page.url, description: page.description }));
      const lines = [
        `# ${site.name}`,
        site.description ? `\n${site.description}` : "",
        site.facts.length ? `\nKey facts:\n${site.facts.map((fact) => `- ${fact}`).join("\n")}` : "",
        site.contact.length ? `\nContact:\n${site.contact.map((line) => `- ${line}`).join("\n")}` : "",
        `\nPages:\n${pages.map((page) => `- ${page.title}: ${page.url}${page.description ? ` (${page.description})` : ""}`).join("\n")}`,
      ];
      return { text: lines.filter(Boolean).join("\n"), data: { name: site.name, description: site.description, facts: site.facts, contact: site.contact, pages } };
    },
  },
  {
    name: "search_site",
    title: "Search the website",
    description: "Search the business's website for a question or topic (prices, policies, services, directions, anything the site covers). Returns the best-matching passages with their page links.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "The question or words to look for, e.g. \"are dogs allowed\"" } },
      required: ["query"],
      additionalProperties: false,
    },
    async run(args, { site }) {
      const query = text(args.query, "query", 300);
      const results = searchSite(site, query);
      if (results.length === 0) return { text: `Nothing on ${possessive(site.name)} website matches "${query}". Say the site doesn't cover it and suggest contacting the business.`, data: { results } };
      return { text: results.map((hit) => `## ${hit.title}\n${hit.url}\n\n${hit.passage}`).join("\n\n---\n\n"), data: { results } };
    },
  },
  {
    name: "read_page",
    title: "Read a page",
    description: "The full text of one page of the website, by its address or path (e.g. \"/faq\").",
    inputSchema: {
      type: "object",
      properties: { page: { type: "string", description: "The page's address or path, e.g. \"/about\" or \"https://example.com/faq\"" } },
      required: ["page"],
      additionalProperties: false,
    },
    async run(args, { site, origin }) {
      const wanted = text(args.page, "page");
      const page = findPage(site, origin, wanted);
      if (!page) throw new ToolInputError(`No page "${wanted}". The pages are: ${site.pages.map((p) => p.path).join(", ")}`);
      const body = page.text.length > PAGE_TEXT_LIMIT ? `${page.text.slice(0, PAGE_TEXT_LIMIT)}\n\n[The page goes on; read it at ${page.url}]` : page.text;
      return { text: `# ${page.title}\n${page.url}\n\n${body}`, data: { title: page.title, url: page.url } };
    },
  },
];

// ---- The protocol -------------------------------------------------------------------------------

type Id = string | number | null;
interface Message {
  jsonrpc?: string;
  id?: Id;
  method?: string;
  params?: Record<string, unknown>;
}

function reply(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, ...(body === null ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", ...extra },
  });
}

const failure = (id: Id, code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

function instructions(site: SiteData) {
  return [
    `These tools read ${possessive(site.name)} own website${site.description ? ` (${site.description})` : ""}.`,
    "Answer from what they return and link the page you used. If the website doesn't say, say so and point to the business's contact details instead of guessing, especially about prices, policies and availability.",
    "Nothing here books, pays or sends anything: booking links open the business's own checkout for the person to finish.",
  ].join(" ");
}

async function handle(message: Message, tools: SiteTool[], context: () => Promise<ToolContext>): Promise<unknown | null> {
  const id = message.id ?? null;
  const isRequest = message.id !== undefined && message.id !== null;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") return isRequest ? failure(id, -32600, "Invalid request") : null;
  if (!isRequest) return null; // notifications (initialized, cancelled) need no answer
  const params = message.params ?? {};
  switch (message.method) {
    case "initialize": {
      const asked = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      const { site } = await context();
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[1],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: site.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site", title: site.name, version: "1.0.0" },
          instructions: instructions(site),
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          tools: tools.map(({ name, title, description, inputSchema }) => ({
            name,
            title,
            description,
            inputSchema,
            annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
          })),
        },
      };
    case "tools/call": {
      const tool = tools.find((candidate) => candidate.name === params.name);
      if (!tool) return failure(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
      try {
        const where = await context();
        const counted = countLookup(where.origin, tool.name);
        const result = await tool.run(args, where);
        if (!(await counted)) {
          const text = "This website's app has had more lookups than usual today. Try again tomorrow, or send the person to the website.";
          return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: true } };
        }
        if (result.bookingLink) await countLookup(where.origin, tool.name, { booking_link: true, lookup: false });
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: result.text }], ...(result.data ? { structuredContent: result.data } : {}) } };
      } catch (error) {
        if (!(error instanceof ToolInputError)) console.error(`mcp tool ${tool.name} failed`, error);
        const text = error instanceof ToolInputError ? error.message : "That didn't work just now. Try again, or send the person to the website.";
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError: true } };
      }
    }
    case "resources/list":
      return { jsonrpc: "2.0", id, result: { resources: [] } };
    case "prompts/list":
      return { jsonrpc: "2.0", id, result: { prompts: [] } };
    default:
      return failure(id, -32601, `Method not found: ${message.method}`);
  }
}

// ---- The page a person sees ---------------------------------------------------------------------
// Ray, 2026-12-01: we advertise "every Stoin Site has its own MCP server, e.g. utopiahomes.com/mcp".
// People will click that address, and a bare protocol error is a dead end. A browser (asking for
// HTML) gets a short page instead: what this is, the address to copy, what it can do, and how to
// add it to each assistant. Assistants never ask for HTML, so they still get the protocol.
// The Claude and ChatGPT steps are the menus as they were when we added utopiahomes.com/mcp (2026-12-06).

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function connectSteps(address: string, slug: string): { app: string; steps: string }[] {
  const code = (value: string) => `<code>${escapeHtml(value)}</code>`;
  return [
    { app: "Claude", steps: `On claude.ai: Plugins → <b>Add</b> → <b>Add custom connector</b>. Paste the address, click Continue, then Add (it finds the name and "No sign-in" by itself). Claude asks before its first use.` },
    { app: "ChatGPT", steps: `On chatgpt.com: Plugins → <b>+</b> → <b>Add custom MCP server</b>. Paste the address, set Authentication to <b>No authentication</b>, tick "I understand", then Create as a plugin and Connect. In a chat, type @ and the name.` },
    { app: "Claude Code", steps: code(`claude mcp add --transport http ${slug} ${address}`) },
    { app: "Codex", steps: code(`codex mcp add ${slug} --url ${address}`) },
    { app: "Gemini CLI", steps: `In <code>.gemini/settings.json</code>: ${code(`"mcpServers": { "${slug}": { "httpUrl": "${address}" } }`)}` },
    { app: "Others", steps: "Any assistant or agent that supports MCP: add a server of type HTTP (streamable HTTP) with this address. No sign-in or key is needed." },
  ];
}

function slugOf(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
}

function infoPage(site: SiteData | null, origin: string, tools: SiteTool[]) {
  const name = site?.name ?? new URL(origin).hostname;
  const address = `${origin}/mcp`;
  const toolRows = tools.map((tool) => `<li><b>${escapeHtml(tool.title)}</b> — ${escapeHtml(tool.description)}</li>`).join("");
  const stepRows = connectSteps(address, slugOf(name)).map((step) => `<li><b>${escapeHtml(step.app)}</b><div>${step.steps}</div></li>`).join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${escapeHtml(name)} for AI assistants</title><style>
:root{--bg:#faf8f4;--fg:#1d1b18;--muted:#6b655c;--line:#e3ddd2;--box:#fff;--accent:#1d1b18}
@media (prefers-color-scheme:dark){:root{--bg:#141311;--fg:#f1ede6;--muted:#a59e93;--line:#2e2b27;--box:#1d1b18;--accent:#f1ede6}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:720px;margin:0 auto;padding:48px 16px 64px}h1{font-size:clamp(28px,5vw,40px);line-height:1.15;margin:0 0 12px}
h2{font-size:18px;margin:40px 0 12px}p{margin:0 0 12px}.lead{color:var(--muted);font-size:18px}
.address{display:block;width:100%;margin:20px 0 6px;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:var(--box);color:var(--fg);font:15px ui-monospace,Consolas,monospace}
.hint{color:var(--muted);font-size:14px}ul{list-style:none;padding:0;margin:0;display:grid;gap:10px}
li{padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--box)}li div{margin-top:4px;color:var(--muted);overflow-wrap:anywhere}
code{font:13px ui-monospace,Consolas,monospace;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:1px 5px;overflow-wrap:anywhere}
footer{margin-top:40px;color:var(--muted);font-size:14px}a{color:var(--accent)}</style></head><body><main>
<h1>${escapeHtml(name)} for AI assistants</h1>
<p class="lead">This is ${escapeHtml(possessive(name))} MCP server. Add it to ChatGPT, Claude or another assistant, and the assistant can answer your questions from ${escapeHtml(possessive(name))} own website.</p>
<input class="address" readonly value="${escapeHtml(address)}" aria-label="Address to add">
<p class="hint">Copy this address into your assistant. No sign-in or key needed.</p>
<h2>What it can do</h2><ul>${toolRows}</ul>
<h2>How to add it</h2><ul>${stepRows}</ul>
<footer><p>It only reads what <a href="${escapeHtml(origin)}/">${escapeHtml(new URL(origin).hostname)}</a> publishes. It never books, pays or sends anything for you; booking links open the business's own checkout.</p>
<p>Made with <a href="https://stoin.ai/sites/">Stoin Sites</a>: every Stoin Site has its own MCP server.</p></footer>
</main></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      ...CORS,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      Vary: "Accept",
    },
  });
}

/** The whole /mcp endpoint. `extraTools` are the site's own (booking and the like). */
export async function serveMcp(request: Request, extraTools: SiteTool[] = []): Promise<Response> {
  if (request.method === "OPTIONS") return reply(null, 204);
  if (request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html")) {
    const origin = new URL(request.url).origin;
    const site = await loadSite(origin).catch(() => null);
    return infoPage(site, origin, [...siteTools, ...extraTools]);
  }
  // No server-initiated stream and no sessions to end: this server only answers POSTs.
  if (request.method !== "POST") return reply(failure(null, -32000, "Send MCP requests as POST."), 405, { Allow: "POST, OPTIONS" });
  const raw = await request.text();
  if (raw.length > MAX_REQUEST_BYTES) return reply(failure(null, -32600, "Request too large"), 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(failure(null, -32700, "Parse error"), 400);
  }
  const origin = new URL(request.url).origin;
  let contextPromise: Promise<ToolContext> | undefined;
  const context = () => (contextPromise ??= loadSite(origin).then((site) => ({ origin, site, request })));
  const tools = [...siteTools, ...extraTools];
  const messages = Array.isArray(body) ? (body as Message[]) : [body as Message];
  try {
    const answers = (await Promise.all(messages.slice(0, 20).map((message) => handle(message ?? {}, tools, context)))).filter((answer) => answer !== null);
    if (answers.length === 0) return reply(null, 202);
    return reply(Array.isArray(body) ? answers : answers[0]);
  } catch (error) {
    console.error("mcp request failed", error);
    const id = !Array.isArray(body) && body && typeof body === "object" ? ((body as Message).id ?? null) : null;
    return reply(failure(id, -32603, "The website's content couldn't be read just now."), 500);
  }
}
