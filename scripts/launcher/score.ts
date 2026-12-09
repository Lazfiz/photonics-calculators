// Scores a launcher on the evaluation set: right calculator first (top 1) and in the first three (top 3), the inputs it
// filled, and whether it declines the questions no calculator answers. Runs the no-model baseline (baseline.ts).
//   npx tsx scripts/launcher/score.ts            # markdown report: scores, then every question it gets wrong
//   npx tsx scripts/launcher/score.ts --json     # one JSON object per question, for comparing launchers
//   npx tsx scripts/launcher/score.ts --decline=0  # when the baseline says "no calculator" (see launch)
// A model launcher is scored the same way: give `scoreAll` a function with the signature of `launch`.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { findSchema } from "../../src/schemas";
import { launch, type LaunchResult } from "./baseline";

export interface Question {
  id: string;
  q: string;
  /** `<category>/<slug>`, or null when no calculator answers it. */
  expect: string | null;
  /** Other calculators that answer it as well. */
  also?: string[];
  /** URL key → value in the page's units, or a choice's option value. */
  inputs: Record<string, number | string>;
  tags: string[];
}

export function loadQuestions(): Question[] {
  const path = fileURLToPath(new URL("./questions.json", import.meta.url));
  return (JSON.parse(readFileSync(path, "utf8")) as { questions: Question[] }).questions;
}

/** Numbers agree to 0.5 % (a typed 0.25 against a computed 0.2500000001), strings exactly. */
export function sameValue(a: number | string | undefined, b: number | string): boolean {
  if (typeof b === "string" || typeof a === "string") return a === b;
  if (a === undefined) return false;
  return b === 0 ? Math.abs(a) < 1e-12 : Math.abs(a - b) <= 0.005 * Math.abs(b);
}

export interface Scored {
  id: string;
  q: string;
  tags: string[];
  expect: string | null;
  got: string[];
  top1: boolean;
  top3: boolean;
  /** Expected inputs it filled right (only counted when top 1 is right). */
  inputsRight: number;
  inputsExpected: number;
  /** Inputs it set to something other than the page default that the question doesn't state, or states otherwise. */
  inputsWrong: string[];
  inputsMissing: string[];
  allInputs: boolean;
  url: string | null;
}

export function scoreOne(question: Question, result: LaunchResult): Scored {
  const accepted = question.expect ? [question.expect, ...(question.also ?? [])] : [];
  const top1 = question.expect === null ? result.candidates.length === 0 : accepted.includes(result.candidates[0]);
  const top3 = question.expect === null ? top1 : result.candidates.slice(0, 3).some((c) => accepted.includes(c));
  const expected = Object.entries(question.inputs);
  let inputsRight = 0;
  const inputsMissing: string[] = [];
  const inputsWrong: string[] = [];
  // Inputs are scored on the calculator expected; a right answer from `also` has other keys, so it scores none.
  if (question.expect !== null && result.candidates[0] === question.expect) {
    for (const [key, value] of expected) {
      if (sameValue(result.inputs[key], value)) inputsRight++;
      else if (result.inputs[key] === undefined) inputsMissing.push(key);
      else inputsWrong.push(`${key}=${result.inputs[key]} (want ${value})`);
    }
    const schema = findSchema(`/${question.expect}`);
    const defaults = new Map<string, number | string>([
      ...(schema?.inputs ?? []).map((i) => [i.key, i.default] as const),
      ...(schema?.choices ?? []).map((c) => [c.key, c.default] as const),
    ]);
    for (const [key, value] of Object.entries(result.inputs)) {
      if (key in question.inputs || sameValue(value, defaults.get(key) ?? NaN)) continue;
      inputsWrong.push(`${key}=${value} (not asked)`);
    }
  } else {
    inputsMissing.push(...expected.map(([key]) => key));
  }
  const allInputs = top1 && inputsMissing.length === 0 && inputsWrong.length === 0;
  return {
    id: question.id, q: question.q, tags: question.tags, expect: question.expect, got: result.candidates, top1, top3,
    inputsRight, inputsExpected: expected.length, inputsWrong, inputsMissing, allInputs, url: result.url,
  };
}

export function scoreAll(questions: Question[], run: (q: string) => LaunchResult = launch): Scored[] {
  return questions.map((question) => scoreOne(question, run(question.q)));
}

const pct = (n: number, d: number) => (d === 0 ? "—" : `${((100 * n) / d).toFixed(0)} %`);

export function summary(scored: Scored[]) {
  const answerable = scored.filter((s) => s.expect !== null);
  const none = scored.filter((s) => s.expect === null);
  const withInputs = answerable.filter((s) => s.inputsExpected > 0);
  const expectedValues = withInputs.reduce((n, s) => n + s.inputsExpected, 0);
  const rightValues = withInputs.reduce((n, s) => n + s.inputsRight, 0);
  const wrongValues = answerable.reduce((n, s) => n + s.inputsWrong.length, 0);
  return {
    questions: scored.length,
    answerable: answerable.length,
    top1: answerable.filter((s) => s.top1).length,
    top3: answerable.filter((s) => s.top3).length,
    withInputs: withInputs.length,
    allInputs: withInputs.filter((s) => s.allInputs).length,
    expectedValues,
    rightValues,
    wrongValues,
    none: none.length,
    declined: none.filter((s) => s.top1).length,
    fullyRight: scored.filter((s) => s.allInputs).length,
  };
}

function report(scored: Scored[]): string {
  const s = summary(scored);
  const lines = [
    `| Measure | Baseline |`,
    `|---|---|`,
    `| Right calculator first (top 1), ${s.answerable} answerable questions | ${s.top1} (${pct(s.top1, s.answerable)}) |`,
    `| Right calculator in the first 3 (top 3) | ${s.top3} (${pct(s.top3, s.answerable)}) |`,
    `| Every stated input right, ${s.withInputs} questions with inputs | ${s.allInputs} (${pct(s.allInputs, s.withInputs)}) |`,
    `| Input values right, of ${s.expectedValues} stated | ${s.rightValues} (${pct(s.rightValues, s.expectedValues)}) |`,
    `| Input values set wrong or not asked for | ${s.wrongValues} |`,
    `| No-calculator questions declined, of ${s.none} | ${s.declined} (${pct(s.declined, s.none)}) |`,
    `| Fully right (calculator and every input, or declined), of ${s.questions} | ${s.fullyRight} (${pct(s.fullyRight, s.questions)}) |`,
    "",
    "By tag (top 1 / all inputs right):",
    "",
    "| Tag | Questions | Top 1 | All inputs right |",
    "|---|---|---|---|",
  ];
  for (const tag of ["plain", "units", "typo", "vague", "none"]) {
    const group = scored.filter((x) => (tag === "plain" ? x.tags.length === 0 : x.tags.includes(tag)));
    lines.push(`| ${tag} | ${group.length} | ${pct(group.filter((x) => x.top1).length, group.length)} | ` +
      `${pct(group.filter((x) => x.allInputs).length, group.length)} |`);
  }
  lines.push("", "Questions it gets wrong:", "", "| Id | Question | Expected | Got (top 3) | Inputs |", "|---|---|---|---|---|");
  for (const x of scored.filter((x) => !x.allInputs)) {
    const inputs = [
      ...x.inputsMissing.map((k) => `missing ${k}`),
      ...x.inputsWrong,
    ].join("; ");
    const got = x.got.length ? x.got.map((g, i) => (i === 0 && !x.top1 ? `**${g}**` : g)).join(", ") : "(declined)";
    lines.push(`| ${x.id} | ${x.q.replace(/\|/g, "\\|")} | ${x.expect ?? "(none)"} | ${got} | ${x.top1 ? inputs : "—"} |`);
  }
  return lines.join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // --decline=0 declines only when the search finds nothing; --decline=1 whenever no page has every word.
  const decline = Number(process.argv.find((a) => a.startsWith("--decline="))?.split("=")[1] ?? 0);
  const scored = scoreAll(loadQuestions(), (q) => launch(q, decline));
  if (process.argv.includes("--json")) for (const x of scored) console.log(JSON.stringify(x));
  else console.log(report(scored));
}
