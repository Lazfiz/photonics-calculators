import test from "node:test";
import assert from "node:assert/strict";

import sitemap from "../src/app/sitemap";
import { RateLimiter } from "../src/lib/report";
import { launch } from "../src/launcher/baseline";
import { handleLaunch, type LaunchDeps } from "../src/launcher/handler";
import { INSTRUCTIONS, JEV_MODEL, JEV_URL, JevError, NONE, jevRequest, launchJev } from "../src/launcher/jev";
import { answerQuestion, DailyCap, dailyCapFrom, DEFAULT_DAILY_CAP, MAX_QUESTION, type LauncherEnv } from "../src/launcher/service";
import { buildSearchIndex } from "../src/registry/search";
import { loadQuestions, scoreAll, scoreAllAsync, summary } from "../scripts/launcher/score";

// The launcher preview, all against a fake Jev API: CI never calls TypeSafe and needs no key.

const KEY = "test-key-never-real";

interface Call {
  url: string;
  init: RequestInit;
  body: { model: string; state: string; questions: { page: { type: string; instructions: string; criteria: Record<string, string> } } };
}

/** A fake Jev that answers with `pick(criteria)` as its probabilities and records each request. */
function fakeJev(pick: (criteria: Record<string, string>) => Record<string, number>, calls: Call[] = []) {
  const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init!.body)) as Call["body"];
    calls.push({ url: String(url), init: init!, body });
    const probabilities = pick(body.questions.page.criteria);
    const choice = Object.keys(probabilities).sort((a, b) => probabilities[b] - probabilities[a])[0];
    return Response.json({ model: "jev-test", answers: { page: { type: "choice", choice, probabilities } }, usage: { input_tokens: 1234 } });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const failing = (status: number | "throw") =>
  (async () => {
    if (status === "throw") throw new TypeError("fetch failed");
    return new Response(`upstream said no; key was ${KEY}`, { status });
  }) as unknown as typeof fetch;

test("jev: one choice question, the shortlist as p0..p19 plus none, the question as the state, a Bearer key", async () => {
  const { fetchImpl, calls } = fakeJev(() => ({ p0: 0.9, none: 0.1 }));
  await launchJev("NOHD for a 5 W 532 nm laser with 1.2 mrad divergence", { apiKey: KEY, fetchImpl });
  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call.url, JEV_URL);
  assert.equal(call.init.method, "POST");
  assert.equal((call.init.headers as Record<string, string>).Authorization, `Bearer ${KEY}`);
  assert.equal(call.body.model, JEV_MODEL);
  assert.equal(call.body.state, "NOHD for a 5 W 532 nm laser with 1.2 mrad divergence");
  assert.deepEqual(Object.keys(call.body.questions), ["page"]);
  const { type, instructions, criteria } = call.body.questions.page;
  assert.equal(type, "choice");
  assert.equal(instructions, INSTRUCTIONS);
  // The site search's pages for the question, up to 20 (fewer when few pages match), then "none".
  const keys = Object.keys(criteria);
  const n = keys.length - 1;
  assert.ok(n >= 1 && n <= 20, `${n} pages`);
  assert.deepEqual(keys, [...Array.from({ length: n }, (_, i) => `p${i}`), "none"]);
  assert.equal(criteria.none, NONE);
  assert.match(criteria.p0, /^.+: .+/, "title: description");
  assert.deepEqual(jevRequest("q", [{ title: "T", description: "D" }]).questions.page.criteria, { p0: "T: D", none: NONE });
  // A broad question fills the whole shortlist.
  const broad = fakeJev(() => ({ p0: 1 }));
  await launchJev("laser beam power", { apiKey: KEY, fetchImpl: broad.fetchImpl });
  assert.equal(Object.keys(broad.calls[0].body.questions.page.criteria).length, 21);
});

test("jev: pages by probability, the first one's inputs read by plain code, 'none' on top declines", async () => {
  const question = "NOHD for a 5 W 532 nm laser with 1.2 mrad divergence";
  const { fetchImpl, calls } = fakeJev((c) => {
    const nohd = Object.keys(c).find((k) => c[k].startsWith("Nominal Ocular Hazard Distance"))!;
    return { p3: 0.05, [nohd]: 0.8, p1: 0.1, none: 0.05 };
  });
  const result = await launchJev(question, { apiKey: KEY, fetchImpl });
  assert.equal(result.candidates[0], "laser-safety/nohd");
  assert.ok(result.candidates.length <= 3 && !result.candidates.includes("none"));
  assert.deepEqual(result.inputs, { power: 5000, wavelength: 532, divergence: 1.2 });
  const url = new URL(result.url!, "https://example.org");
  assert.equal(url.pathname, "/laser-safety/nohd");
  assert.deepEqual(Object.fromEntries(url.searchParams), { power: "5000", wavelength: "532", divergence: "1.2" });
  assert.equal(result.inputTokens, 1234);
  assert.equal(calls.length, 1);

  const declined = await launchJev("cheapest supplier of 1064 nm mirrors", { apiKey: KEY, fetchImpl: fakeJev(() => ({ none: 0.7, p0: 0.3 })).fetchImpl });
  assert.deepEqual([declined.candidates, declined.url], [[], null]);
});

test("jev: a failure is a JevError naming only the status: no key, no response body", async () => {
  for (const status of [401, 429, 500, "throw"] as const) {
    await assert.rejects(launchJev("gaussian beam waist", { apiKey: KEY, fetchImpl: failing(status) }), (error: Error) => {
      assert.ok(error instanceof JevError);
      assert.ok(!error.message.includes(KEY) && !error.message.includes("upstream"), error.message);
      return true;
    });
  }
  const garbage = (async () => Response.json({ nope: true })) as unknown as typeof fetch;
  await assert.rejects(launchJev("gaussian beam waist", { apiKey: KEY, fetchImpl: garbage }), JevError);
});

test("score.ts: a Jev that always picks p0 ranks first what the site search ranks first, on both sets", async () => {
  const { fetchImpl } = fakeJev(() => ({ p0: 0.6, p1: 0.3, none: 0.1 }));
  for (const set of ["questions", "heldout"] as const) {
    const questions = loadQuestions(set);
    const jev = summary(await scoreAllAsync(questions, (q) => launchJev(q, { apiKey: KEY, fetchImpl })));
    const baseline = summary(scoreAll(questions, (q) => launch(q)));
    assert.equal(jev.top1, baseline.top1, set);
    assert.equal(jev.rightValues, baseline.rightValues, set);
  }
});

const ENV: LauncherEnv = { LAUNCHER_PREVIEW: "1", TYPESAFE_API_KEY: KEY };

test("service: Jev when keyed; the baseline without a key, past the daily cap, on a Jev error, or when chosen", async () => {
  const { fetchImpl, calls } = fakeJev(() => ({ p0: 0.6, p1: 0.25, p2: 0.1, none: 0.05 }));
  const ok = await answerQuestion("free spectral range of a 2 mm etalon", ENV, new DailyCap(10), fetchImpl);
  assert.deepEqual([ok.backend, ok.fallback, ok.declined], ["jev", undefined, false]);
  assert.ok(ok.pages.length >= 1 && ok.pages.length <= 3);
  assert.equal(ok.pages[0].href, "/spectroscopy/etalon-fsr");
  assert.equal(ok.pages[0].url, "/spectroscopy/etalon-fsr?d=2000");
  assert.deepEqual(ok.pages[0].inputs.map((i) => i.value), ["2000 µm"]);
  assert.ok(ok.pages[0].title && ok.pages[0].description);

  const noKey = await answerQuestion("free spectral range of a 2 mm etalon", { LAUNCHER_PREVIEW: "1" }, new DailyCap(10), fetchImpl);
  assert.deepEqual([noKey.backend, noKey.fallback], ["baseline", "no-key"]);
  const chosen = await answerQuestion("etalon fsr", { ...ENV, LAUNCHER_BACKEND: "baseline" }, new DailyCap(10), fetchImpl);
  assert.deepEqual([chosen.backend, chosen.fallback], ["baseline", undefined]);
  const capped = await answerQuestion("etalon fsr", ENV, new DailyCap(0), fetchImpl);
  assert.deepEqual([capped.backend, capped.fallback], ["baseline", "daily-cap"]);
  const broken = await answerQuestion("etalon fsr", ENV, new DailyCap(10), failing(500));
  assert.deepEqual([broken.backend, broken.fallback], ["baseline", "jev-error"]);
  assert.equal(calls.length, 1, "only the first question reached Jev");

  const declined = await answerQuestion("write a laser safety SOP", ENV, new DailyCap(10), fakeJev(() => ({ none: 0.9, p0: 0.1 })).fetchImpl);
  assert.deepEqual([declined.declined, declined.pages], [true, []]);
});

test("service: the daily cap resets each UTC day and reads LAUNCHER_JEV_DAILY_CAP", () => {
  const cap = new DailyCap(2);
  const day = Date.UTC(2026, 11, 9, 12);
  assert.deepEqual([cap.take(day), cap.take(day + 1), cap.take(day + 2)], [true, true, false]);
  assert.equal(cap.take(day + 24 * 3600 * 1000), true);
  assert.equal(dailyCapFrom({ LAUNCHER_JEV_DAILY_CAP: "0" }).take(), false);
  const fallback = dailyCapFrom({ LAUNCHER_JEV_DAILY_CAP: "lots" });
  for (let i = 0; i < DEFAULT_DAILY_CAP; i++) assert.ok(fallback.take(day));
  assert.equal(fallback.take(day), false);
});

const deps = (env: LauncherEnv, fetchImpl?: typeof fetch): LaunchDeps => ({
  env,
  perMinute: new RateLimiter(10, 60_000),
  perDay: new RateLimiter(100, 86_400_000),
  jevCap: new DailyCap(1000),
  fetchImpl,
});

const ask = (body: unknown, ip = "203.0.113.7") =>
  new Request("https://example.org/api/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("route: a 404 unless LAUNCHER_PREVIEW=1, whatever else is set", async () => {
  for (const env of [{}, { LAUNCHER_PREVIEW: "0", TYPESAFE_API_KEY: KEY }, { LAUNCHER_PREVIEW: "true" }]) {
    const response = await handleLaunch(ask({ q: "etalon fsr" }), deps(env));
    assert.equal(response.status, 404);
  }
});

test("route: question required, at most 300 characters; the answer is not cached and carries no key", async () => {
  const { fetchImpl } = fakeJev(() => ({ p0: 1 }));
  const d = deps(ENV, fetchImpl);
  assert.equal((await handleLaunch(ask({}), d)).status, 400);
  assert.equal((await handleLaunch(ask("not json"), d)).status, 400);
  assert.equal((await handleLaunch(ask({ q: "   " }), d)).status, 400);
  assert.equal((await handleLaunch(ask({ q: "a".repeat(MAX_QUESTION + 1) }), d)).status, 400);
  const response = await handleLaunch(ask({ q: `etalon fsr ${"x".repeat(MAX_QUESTION - 11)}` }), d);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const text = await response.text();
  assert.ok(!text.includes(KEY));
  assert.equal(JSON.parse(text).backend, "jev");
});

test("route: 10 questions a minute and 100 a day per visitor", async () => {
  const d = deps({ ...ENV, LAUNCHER_BACKEND: "baseline" });
  for (let i = 0; i < 10; i++) assert.equal((await handleLaunch(ask({ q: "etalon fsr" }), d)).status, 200);
  const limited = await handleLaunch(ask({ q: "etalon fsr" }), d);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("Retry-After")) > 0);
  assert.equal((await handleLaunch(ask({ q: "etalon fsr" }, "198.51.100.1"), d)).status, 200, "another visitor");

  const daily = { ...deps({ ...ENV, LAUNCHER_BACKEND: "baseline" }), perMinute: new RateLimiter(1000, 60_000) };
  for (let i = 0; i < 100; i++) await handleLaunch(ask({ q: "etalon fsr" }), daily);
  assert.equal((await handleLaunch(ask({ q: "etalon fsr" }), daily)).status, 429);
});

test("hidden: /launcher is noindex and in neither the sitemap nor the site search", async () => {
  const { metadata } = await import("../src/app/launcher/page");
  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.ok(!sitemap().some((entry) => new URL(entry.url).pathname.startsWith("/launcher")));
  assert.ok(!buildSearchIndex().some((item) => item.href.startsWith("/launcher")));
});
