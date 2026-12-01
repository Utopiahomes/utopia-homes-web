import { serveMcp } from "./_lib/mcp.js";
import { extraTools } from "./_lib/site-tools.js";

// /mcp (rewritten here in vercel.json): the site's app for AI assistants. See _lib/mcp.ts.
export const POST = (request: Request) => serveMcp(request, extraTools);
export const GET = POST;
export const OPTIONS = POST;
