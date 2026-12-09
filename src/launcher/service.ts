// The launcher behind the preview route: which backend answers, the daily cap on paid calls, and the fallback to the
// baseline. Kept apart from the route so tests can drive it with a fake environment and fetch.
import { findSchema } from "../schemas";
import { displayName, findCalculator } from "../registry";
import { fillInputs, launch, type LaunchResult } from "./baseline";
import { launchJev } from "./jev";

/** Longest question the route takes, in characters. */
export const MAX_QUESTION = 300;
/** Jev calls a day across all visitors when `LAUNCHER_JEV_DAILY_CAP` is not set. */
export const DEFAULT_DAILY_CAP = 2000;

/** The server environment the launcher reads. `TYPESAFE_API_KEY` stays on the server. */
export interface LauncherEnv {
  [name: string]: string | undefined;
  LAUNCHER_PREVIEW?: string;
  LAUNCHER_BACKEND?: string;
  LAUNCHER_JEV_DAILY_CAP?: string;
  TYPESAFE_API_KEY?: string;
}

export const previewEnabled = (env: LauncherEnv) => env.LAUNCHER_PREVIEW === "1";

/** Counts calls per UTC day. In memory, so per server instance: a ceiling on spend, not an exact count. */
export class DailyCap {
  private day = "";
  private used = 0;

  constructor(private readonly limit: number) {}

  take(now = Date.now()): boolean {
    const day = new Date(now).toISOString().slice(0, 10);
    if (day !== this.day) {
      this.day = day;
      this.used = 0;
    }
    if (this.used >= this.limit) return false;
    this.used += 1;
    return true;
  }
}

export type Backend = "jev" | "baseline";
/** Why the baseline answered when Jev was the configured backend. */
export type Fallback = "no-key" | "daily-cap" | "jev-error";

export interface PageChoice {
  href: string;
  title: string;
  description: string;
  /** The page with the inputs read from the question in its query. */
  url: string;
  inputs: { key: string; label: string; value: string }[];
}

export interface LauncherAnswer {
  backend: Backend;
  fallback?: Fallback;
  /** No calculator computes what the question asks. */
  declined: boolean;
  /** Best first: the pick, then up to two alternatives. */
  pages: PageChoice[];
}

/** A page with the inputs read from the question, labelled as the page labels them. */
function pageChoice(href: string, question: string): PageChoice | null {
  const calculator = findCalculator(href);
  if (!calculator) return null;
  const schema = findSchema(href);
  const values = schema ? fillInputs(schema, question) : {};
  const inputs = schema
    ? Object.entries(values).map(([key, value]) => {
        const input = schema.inputs.find((i) => i.key === key);
        if (input) return { key, label: input.label, value: input.unit ? `${value} ${input.unit}` : String(value) };
        const choice = schema.choices?.find((c) => c.key === key);
        return { key, label: choice?.label ?? key, value: choice?.options.find((o) => o.value === value)?.label ?? String(value) };
      })
    : [];
  const query = new URLSearchParams(Object.entries(values).map(([k, v]) => [k, String(v)])).toString();
  return { href, title: displayName(calculator), description: calculator.description, url: `${href}${query ? `?${query}` : ""}`, inputs };
}

function toAnswer(result: LaunchResult, question: string, backend: Backend, fallback?: Fallback): LauncherAnswer {
  const pages = result.candidates.map((c) => pageChoice(`/${c}`, question)).filter((p): p is PageChoice => p !== null);
  return { backend, ...(fallback ? { fallback } : {}), declined: pages.length === 0, pages };
}

/**
 * Answers a question with the configured backend: Jev when `LAUNCHER_BACKEND` is "jev" (the default) and a key is set,
 * else the baseline. Jev's calls count against `cap`; past it, and on any Jev failure, the baseline answers. Never
 * throws for a Jev failure.
 */
export async function answerQuestion(
  question: string,
  env: LauncherEnv,
  cap: DailyCap,
  fetchImpl?: typeof fetch,
): Promise<LauncherAnswer> {
  const baseline = (fallback?: Fallback) => toAnswer(launch(question), question, "baseline", fallback);
  if ((env.LAUNCHER_BACKEND ?? "jev") !== "jev") return baseline();
  const apiKey = env.TYPESAFE_API_KEY;
  if (!apiKey) return baseline("no-key");
  if (!cap.take()) return baseline("daily-cap");
  try {
    return toAnswer(await launchJev(question, { apiKey, fetchImpl }), question, "jev");
  } catch {
    return baseline("jev-error");
  }
}

/** The daily Jev cap from `LAUNCHER_JEV_DAILY_CAP` (a whole number, 0 turns Jev off), else the default. */
export function dailyCapFrom(env: LauncherEnv): DailyCap {
  const text = env.LAUNCHER_JEV_DAILY_CAP?.trim();
  const n = text ? Number(text) : NaN;
  return new DailyCap(Number.isInteger(n) && n >= 0 ? n : DEFAULT_DAILY_CAP);
}
