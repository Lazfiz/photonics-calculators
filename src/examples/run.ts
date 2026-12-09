import { findSchema } from "../schemas";
import { runSchema, type RunResult } from "../schemas/run";
import type { CalculatorSchema } from "../schemas/types";
import type { ExampleContext, WorkedExample } from "./types";

const SUPERSCRIPT: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };

/**
 * A number to `digits` significant figures: plain between 0.001 and 10⁵ ("0.0781", "283", "13 600"), else in powers of
 * ten ("4.06 × 10⁵"). Thousands are grouped with a thin space from 10 000.
 */
export function formatNumber(x: number, digits = 3): string {
  return minus(formatMagnitude(x, digits));
}

/** A typographic minus sign in place of the hyphen. */
const minus = (text: string) => text.replace(/^-/, "\u2212");

function formatMagnitude(x: number, digits: number): string {
  if (x === 0) return "0";
  const a = Math.abs(x);
  if (a >= 1e5 || a < 1e-3) {
    const [mantissa, exponent] = x.toExponential(digits - 1).split("e");
    return `${mantissa} × 10${[...String(Number(exponent))].map((ch) => SUPERSCRIPT[ch]).join("")}`;
  }
  const decimals = Math.max(0, digits - 1 - Math.floor(Math.log10(a)));
  const fixed = x.toFixed(decimals);
  return Math.abs(Number(fixed)) >= 1e4 ? fixed.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : fixed;
}

/** A value with its unit: no space before ° and ′, a no-break space before anything else; none for a pure number. */
export function withUnit(text: string, unit: string): string {
  if (!unit) return text;
  return /^[°′]/.test(unit) ? `${text}${unit}` : `${text} ${unit}`;
}

/** An input as the example typed it: the number itself, not rounded. */
const typed = (x: number) =>
  Math.abs(x) >= 1e5 || (x !== 0 && Math.abs(x) < 1e-3) ? formatNumber(x, 6).replace(/\.?0+(?= ×)/, "") : minus(String(x));

export interface ExampleRun {
  example: WorkedExample;
  schema: CalculatorSchema;
  run: RunResult;
  context: ExampleContext;
  /** The inputs the example sets: label, and value with unit (choices by their option label). */
  inputs: { key: string; label: string; value: string }[];
  results: { key: string; label: string; value: string; digits: number }[];
  steps: string[];
  check: { text: string; pass: boolean };
  /** The page with the example's inputs in its query, as a shared link carries them. */
  url: string;
}

/** Runs an example through its page's schema and fills in its text. Throws on a missing schema, key or result. */
export function runExample(example: WorkedExample): ExampleRun {
  const schema = findSchema(example.href);
  if (!schema) throw new Error(`${example.href}: no schema, so no worked example`);
  const values: Record<string, number | string> = Object.fromEntries([
    ...(schema.choices ?? []).map((c) => [c.key, c.default] as const),
    ...schema.inputs.map((i) => [i.key, i.default] as const),
  ]);
  for (const [key, value] of Object.entries(example.inputs)) {
    if (!(key in values)) throw new Error(`${example.href}: no input "${key}"`);
    values[key] = value;
  }
  const run = runSchema(schema, values);
  const outputSpec = (key: string) => {
    const spec = schema.outputs.find((o) => o.key === key);
    if (!spec) throw new Error(`${example.href}: no output "${key}"`);
    return spec;
  };
  const inputSpec = (key: string) => schema.inputs.find((i) => i.key === key);
  const out = (key: string) => {
    const v = run.outputs[outputSpec(key).key];
    if (v === null || v === undefined) throw new Error(`${example.href}: no result for "${key}" (${run.warnings.join(" ")})`);
    return v;
  };
  const context: ExampleContext = {
    inputs: run.inputs as Record<string, number | string>,
    out,
    input(key) {
      const spec = inputSpec(key);
      if (!spec) throw new Error(`${example.href}: no numeric input "${key}"`);
      return withUnit(typed(values[key] as number), spec.unit);
    },
    output: (key, digits = 3) => withUnit(formatNumber(out(key), digits), outputSpec(key).unit),
    value: (x, unit, digits = 3) => withUnit(formatNumber(x, digits), unit),
  };
  const inputs = Object.keys(example.inputs).map((key) => {
    const choice = schema.choices?.find((c) => c.key === key);
    if (choice) {
      const option = choice.options.find((o) => o.value === values[key]);
      if (!option) throw new Error(`${example.href}: ${key} = "${values[key]}" is not an option`);
      return { key, label: choice.label, value: option.label };
    }
    return { key, label: inputSpec(key)!.label, value: context.input(key) };
  });
  const results = example.results.map((entry) => {
    const [key, digits] = typeof entry === "string" ? [entry, 3] : entry;
    return { key, label: outputSpec(key).label, value: context.output(key, digits), digits };
  });
  const query = new URLSearchParams(Object.entries(example.inputs).map(([k, v]) => [k, String(v)])).toString();
  return {
    example, schema, run, context, inputs, results,
    steps: example.steps(context),
    check: example.check(context),
    url: `${example.href}?${query}`,
  };
}
