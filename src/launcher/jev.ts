// The Jev launcher: the site search shortlists 20 pages, TypeSafe's Jev model picks one of them or declines, and the
// baseline's plain code (fillInputs) reads the inputs. Jev only chooses among listed options. It writes no text and no
// numbers, and the calculators do all the maths. Request format: POST /v1/systemone with one `choice` question.
// Server-side only: the API key never reaches a browser, and nothing here logs it or the question.
import { rankCalculators } from "../mcp/tools";
import { findSchema } from "../schemas";
import { fillInputs, type LaunchResult } from "./baseline";

export const JEV_URL = "https://api.typesafe.ai/v1/systemone";
export const JEV_MODEL = "jev-latest";
/** How many pages the site search hands Jev. */
export const SHORTLIST = 20;

export const INSTRUCTIONS =
  "Which calculator page should open to answer the engineer's question? Choose none when no listed page computes what is asked.";
export const NONE =
  "None of these pages: the question asks for something no listed calculator computes (a price, supplier, design or opinion)";

export interface JevOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  url?: string;
  model?: string;
  /** Per request. The site's route keeps it short and falls back to the baseline; the scoring script waits longer. */
  timeoutMs?: number;
  /** Retries on a network error, 429 or 5xx. The route uses none: a failure falls back to the baseline at once. */
  retries?: number;
}

export interface JevResult extends LaunchResult {
  /** Every option's probability by `<category>/<slug>`, and "none". */
  probabilities: Record<string, number>;
  inputTokens: number;
}

interface JevAnswer {
  type: string;
  choice?: string;
  probabilities?: Record<string, number>;
}

/** The request body for one question: the shortlist as options p0..p19, then "none". */
export function jevRequest(question: string, shortlist: { title: string; description: string }[], model = JEV_MODEL) {
  const criteria: Record<string, string> = {};
  shortlist.forEach((page, i) => (criteria[`p${i}`] = `${page.title}: ${page.description}`));
  criteria.none = NONE;
  return { model, state: question, questions: { page: { type: "choice", instructions: INSTRUCTIONS, criteria } } };
}

/** Jev's error, without the response body echoing the request (which holds the question) or anything of the key. */
export class JevError extends Error {
  constructor(readonly status: number | "network" | "bad-response") {
    super(`Jev request failed: ${status}`);
  }
}

async function post(body: unknown, options: JevOptions): Promise<{ answers: Record<string, JevAnswer>; usage?: { input_tokens?: number } }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetchImpl(options.url ?? JEV_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
      });
    } catch {
      if (attempt >= (options.retries ?? 0)) throw new JevError("network");
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      continue;
    }
    if (response.ok) {
      const json = (await response.json().catch(() => null)) as { answers?: Record<string, JevAnswer> } | null;
      if (!json?.answers?.page) throw new JevError("bad-response");
      return json as { answers: Record<string, JevAnswer> };
    }
    if (!(response.status === 429 || response.status >= 500) || attempt >= (options.retries ?? 0)) {
      throw new JevError(response.status);
    }
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
  }
}

/**
 * Jev's answer to a question: the pages by probability, at most three, with the first one's inputs; no pages when
 * "none" is the most probable option. Throws a JevError when the API fails, so the caller can fall back.
 */
export async function launchJev(question: string, options: JevOptions): Promise<JevResult> {
  const shortlist = rankCalculators(question, SHORTLIST).results.map((r) => r.item);
  // Nothing on the site matches a word of it: there is nothing to choose from, so no call.
  if (shortlist.length === 0) return { candidates: [], inputs: {}, url: null, probabilities: {}, inputTokens: 0 };

  const json = await post(jevRequest(question, shortlist, options.model), options);
  const answer = json.answers.page;
  const keyOf = (option: string) => (option === "none" ? "none" : shortlist[Number(option.slice(1))]?.href.slice(1));
  const probabilities: Record<string, number> = {};
  for (const [option, p] of Object.entries(answer.probabilities ?? (answer.choice ? { [answer.choice]: 1 } : {}))) {
    const key = keyOf(option);
    if (key && Number.isFinite(p)) probabilities[key] = p;
  }
  const ranked = Object.keys(probabilities).sort((a, b) => probabilities[b] - probabilities[a]);
  if (ranked.length === 0) throw new JevError("bad-response");
  const inputTokens = json.usage?.input_tokens ?? 0;
  if (ranked[0] === "none") return { candidates: [], inputs: {}, url: null, probabilities, inputTokens };

  const candidates = ranked.filter((k) => k !== "none").slice(0, 3);
  const href = `/${candidates[0]}`;
  const schema = findSchema(href);
  const inputs = schema ? fillInputs(schema, question) : {};
  const query = new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])).toString();
  return { candidates, inputs, url: `${href}${query ? `?${query}` : ""}`, probabilities, inputTokens };
}
