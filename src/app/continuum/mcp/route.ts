/**
 * Continuum's MCP endpoint, for photonics-calculators' Next app (owner decisions A3 (a), A4, A6).
 * Copy to `src/app/continuum/mcp/route.ts` there; `docs/mcp-route.md` in continuum-sim has every step.
 *
 * The server itself is the prebuilt bundle in `vendor/continuum-mcp/` (continuum-sim's `pnpm --filter @continuum/mcp
 * bundle`: continuum-mcp.mjs, worker.mjs, continuum_kernel_bg.wasm), loaded at run time so that Next's bundler leaves
 * it alone: its tool calls run in worker threads started from worker.mjs, and the kernel is read from the .wasm,
 * both by path. `outputFileTracingIncludes` in next.config ships the folder with this function.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { sendReport } from "@/lib/report-send";

// A Node function (worker_threads, the file system) that may compute for up to the SPEC's 60 s per call. The bundle
// stops a computation at 55 s, so its refusal (with the app's permalink) is sent before the function is cut off.
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Where the bundle is: `vendor/continuum-mcp` in the app, or `CONTINUUM_MCP_DIR`. */
const DIR = process.env.CONTINUUM_MCP_DIR || join(process.cwd(), "vendor", "continuum-mcp");

interface ContinuumReport { tool: string; message: string; arguments: string; permalink: string; contact: string }
type Handler = (request: Request) => Promise<Response>;

/**
 * report_problem → photonics-calculators' own sender (Resend; same recipient), source "continuum-mcp". The report's
 * page is this endpoint, and the tool, the permalink and the arguments travel in the message (the site's report has
 * no fields for them).
 */
async function sendContinuumReport(r: ContinuumReport, { origin }: { origin: string }): Promise<{ ok: boolean }> {
  const message = [
    r.message,
    "",
    `Tool: ${r.tool}`,
    ...(r.permalink ? [`Permalink: ${r.permalink}`] : []),
    ...(r.arguments ? [`Arguments: ${r.arguments}`] : []),
  ].join("\n");
  const sent = await sendReport({ href: "/continuum/mcp", query: new URLSearchParams({ tool: r.tool }).toString(), message, contact: r.contact }, origin, "continuum-mcp");
  return { ok: sent.ok };
}

let handler: Promise<Handler> | null = null;
function continuum(): Promise<Handler> {
  handler ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ pathToFileURL(join(DIR, "continuum-mcp.mjs")).href)
    .then((m: { createContinuumHandler: (o: { dir: string; sendReport: typeof sendContinuumReport }) => Handler }) =>
      m.createContinuumHandler({ dir: DIR, sendReport: sendContinuumReport }));
  return handler;
}

/** Every method goes to the handler: POST is JSON-RPC; OPTIONS is CORS; GET and DELETE answer 405 (no SSE, no session). */
const handle = async (request: Request) => (await continuum())(request);
export const POST = handle;
export const GET = handle;
export const DELETE = handle;
export const OPTIONS = handle;
