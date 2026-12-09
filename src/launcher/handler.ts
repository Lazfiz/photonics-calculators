// The launcher preview's POST handler, apart from route.ts so tests can give it its own environment, limits and fetch.
import { clientIp, RateLimiter } from "../lib/report";
import { answerQuestion, MAX_QUESTION, previewEnabled, type DailyCap, type LauncherEnv } from "./service";

export interface LaunchDeps {
  env: LauncherEnv;
  /** Per visitor (client IP): 10 a minute and 100 a day on the site. */
  perMinute: RateLimiter;
  perDay: RateLimiter;
  /** Jev calls a day across all visitors. */
  jevCap: DailyCap;
  fetchImpl?: typeof fetch;
}

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const error = (message: string, status: number, headers: Record<string, string> = {}) =>
  Response.json({ error: message }, { status, headers: { ...NO_STORE, ...headers } });

/**
 * `POST /api/launch` with `{ "q": "…" }`: the page to open, with its inputs, and two alternatives, or a decline. A 404
 * unless `LAUNCHER_PREVIEW=1`. Logs nothing: not the question, not the key.
 */
export async function handleLaunch(request: Request, deps: LaunchDeps): Promise<Response> {
  if (!previewEnabled(deps.env)) return error("Not found.", 404);

  const ip = clientIp(request);
  const minute = deps.perMinute.check(ip);
  if (!minute.allowed) return error("Too many questions; wait a minute.", 429, { "Retry-After": String(minute.resetSeconds) });
  const day = deps.perDay.check(ip);
  if (!day.allowed) return error("That is today's limit of questions from this address.", 429, { "Retry-After": String(day.resetSeconds) });

  const body = (await request.json().catch(() => null)) as { q?: unknown } | null;
  const question = typeof body?.q === "string" ? body.q.trim() : "";
  if (!question) return error('Send {"q": "your question"}.', 400);
  if ([...question].length > MAX_QUESTION) return error(`Questions are limited to ${MAX_QUESTION} characters.`, 400);

  const answer = await answerQuestion(question, deps.env, deps.jevCap, deps.fetchImpl);
  return Response.json(answer, { headers: NO_STORE });
}
