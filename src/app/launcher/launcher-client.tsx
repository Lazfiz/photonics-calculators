"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { LauncherAnswer, PageChoice } from "../../launcher/service";

type Status =
  | { kind: "idle" }
  | { kind: "asking" }
  | { kind: "answer"; answer: LauncherAnswer }
  | { kind: "error"; message: string };

const LINK = "text-legend underline decoration-legend-3/60 underline-offset-[3px] hover:decoration-legend";

const SOURCE: Record<string, string> = {
  jev: "Answered by Jev, from the site search's top 20.",
  baseline: "Answered by the site search.",
  "no-key": "Answered by the site search (no Jev key on this server).",
  "daily-cap": "Answered by the site search (today's Jev calls are used up).",
  "jev-error": "Answered by the site search (Jev did not answer).",
};

function Inputs({ page }: { page: PageChoice }) {
  if (page.inputs.length === 0) return <p className="mt-2 text-legend-3">No numbers read from the question: the page opens with its defaults.</p>;
  return (
    <dl className="mt-2 space-y-1 sm:grid sm:grid-cols-[auto_1fr] sm:gap-x-4 sm:gap-y-0.5 sm:space-y-0">
      {page.inputs.map((input) => (
        <div key={input.key} className="flex flex-wrap items-baseline justify-between gap-x-3 sm:contents">
          <dt className="text-legend-2">{input.label}</dt>
          <dd className="font-mono text-legend">{input.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The launcher preview's form: one question in, the page to open (with its inputs) and two alternatives out. */
export default function LauncherClient({ maxLength }: { maxLength: number }) {
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) return;
    setStatus({ kind: "asking" });
    try {
      const response = await fetch("/api/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: question }),
      });
      const json = await response.json();
      setStatus(response.ok ? { kind: "answer", answer: json as LauncherAnswer } : { kind: "error", message: json.error ?? "Something went wrong." });
    } catch {
      setStatus({ kind: "error", message: "No answer from the server; try again." });
    }
  }

  const answer = status.kind === "answer" ? status.answer : null;
  const [pick, ...alternatives] = answer?.pages ?? [];

  return (
    <>
      <form onSubmit={ask} className="panel p-4 text-sm sm:px-6" role="search">
        <label className="block">
          <span className="font-mono text-base font-bold text-legend">Question</span>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={maxLength}
            placeholder="NOHD for a 5 W 532 nm laser with 1.2 mrad divergence"
            autoComplete="off"
            className="mt-2 block w-full rounded-[2px] border border-seam bg-screen px-3 py-2 text-base text-legend focus:outline-2 focus:outline-offset-2 focus:outline-phosphor"
          />
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <button type="submit" disabled={status.kind === "asking"} className="key disabled:opacity-60">
            {status.kind === "asking" ? "Finding…" : "Find the calculator"}
          </button>
          <span className="font-mono text-xs text-legend-3">{question.length}/{maxLength}</span>
        </div>
        {status.kind === "error" && <p className="mt-3 text-signal" role="alert">{status.message}</p>}
      </form>

      <div aria-live="polite">
        {answer && answer.declined && (
          <section className="panel p-4 text-sm sm:px-6">
            <h2 className="font-mono text-base font-bold text-legend">No calculator here does that</h2>
            <p className="mt-2 text-legend-2">
              Browse <Link href="/#all-categories" className={LINK}>every category</Link>; each lists its calculators A to Z.
            </p>
            <p className="mt-3 font-mono text-xs text-legend-3">{SOURCE[answer.fallback ?? answer.backend]}</p>
          </section>
        )}
        {pick && answer && (
          <section aria-labelledby="launch-pick" className="panel p-4 text-sm sm:px-6">
            <h2 id="launch-pick" className="font-mono text-base font-bold text-legend">{pick.title}</h2>
            <p className="mt-1 text-legend-2">{pick.description}</p>
            <Inputs page={pick} />
            <p className="mt-4">
              {/* A full load, so the page reads its inputs from the query as it does for a shared link. */}
              <a href={pick.url} className="key">Open the calculator</a>
            </p>
            {alternatives.length > 0 && (
              <>
                <h3 className="mt-5 font-mono text-xs uppercase tracking-wide text-legend-3">Or perhaps</h3>
                <ul className="mt-1 space-y-1.5">
                  {alternatives.map((page) => (
                    <li key={page.href}>
                      <a href={page.url} className={`font-mono ${LINK}`}>{page.title}</a>
                      <span className="text-legend-2"> · {page.description}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-4 font-mono text-xs text-legend-3">{SOURCE[answer.fallback ?? answer.backend]}</p>
          </section>
        )}
      </div>
    </>
  );
}
