// A number field and the tool of the same page accept the same range (docs/audit/review-2026-12-examples.md). Without an
// upper limit a typed 1e300 reaches the formulas. Reads the page source; a field whose limits are expressions, or that
// is drawn some other way, is skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { schemas } from "../src/schemas";

const CHECKED = ["laser-safety", "fiber-optics", "free-space-comms", "detectors"];

/** Limits in the JSX of the field that sets this input: a number, undefined when absent, NaN for an expression. */
function fieldLimits(page: string, key: string): { min?: number; max?: number } | null {
  const setter = new RegExp(`\\[\\s*\\w+,\\s*(\\w+)\\s*\\] = useURLState\\(\\s*"${key}"`).exec(page)?.[1];
  const at = setter ? page.indexOf(`onChange={${setter}}`) : -1;
  if (at < 0) {
    // A field built from a list, { label, val, set: setX, max: 100 }: only its upper limit is looked at.
    const item = setter && new RegExp(`\\{[^{}]*\\bset: ${setter}\\b[^{}]*\\}`).exec(page)?.[0];
    if (!item) return null;
    const max = /\bmax: ([^,}]+)/.exec(item)?.[1];
    return { min: NaN, max: max === undefined ? undefined : Number(max) };
  }
  const field = page.slice(page.lastIndexOf("Input", at), page.indexOf("/>", at));
  const limit = (name: string) => {
    const text = new RegExp(`\\b${name}=\\{([^}]+)\\}`).exec(field)?.[1];
    return text === undefined ? undefined : Number(text);
  };
  return { min: limit("min"), max: limit("max") };
}

for (const category of CHECKED) {
  test(`page fields: ${category} has the limits of its tools`, () => {
    const wrong: string[] = [];
    let fields = 0;
    for (const schema of schemas.filter((s) => s.href.startsWith(`/${category}/`))) {
      const file = join(process.cwd(), "src", "app", schema.href, "page-client.tsx");
      if (!existsSync(file)) continue;
      const page = readFileSync(file, "utf8");
      for (const input of schema.inputs) {
        const limits = fieldLimits(page, input.key);
        if (!limits) continue;
        fields++;
        for (const side of ["min", "max"] as const) {
          const limit = limits[side];
          if (!Number.isNaN(limit) && limit !== input[side]) wrong.push(`${schema.href} ${input.key} ${side}: field ${limit}, tool ${input[side]}`);
        }
      }
    }
    assert.ok(fields > 0);
    assert.deepEqual(wrong, []);
  });
}
