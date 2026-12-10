import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import WorkedExample from "../src/components/worked-example";
import { examples, findExample } from "../src/examples";
import { formatNumber, runExample } from "../src/examples/run";
import { findCalculator } from "../src/registry";
import { parseInputs, runSchema } from "../src/schemas/run";

// Words that pad rather than inform (docs/worked-examples.md, "Voice").
const FILLER = [
  "delve", "crucial", "seamless", "robust", "leverage", "comprehensive", "in conclusion", "it's worth noting",
  "it is worth noting", "it is important to note", "let's", "simply", "easily", "straightforward", "game-changer",
  "unlock", "harness", "elevate", "journey", "navigate", "landscape", "realm", "furthermore", "moreover",
  "in today's", "whether you're", "dive into", "boasts", "cutting-edge", "state-of-the-art", "!",
];

const textOf = (example: (typeof examples)[number]) => {
  const run = runExample(example);
  return [example.title, example.scenario, ...run.steps, run.check.text].join("\n");
};

test("worked examples: at least ten, one per page, each on a live calculator page with a schema", () => {
  assert.ok(examples.length >= 10);
  assert.equal(new Set(examples.map((e) => e.href)).size, examples.length, "one example per page");
  for (const example of examples) {
    assert.ok(findCalculator(example.href), `${example.href} is not a calculator page`);
    assert.equal(findExample(example.href), example);
  }
});

test("worked examples: the shared link reproduces the inputs through the same parser as the API, within range", () => {
  for (const example of examples) {
    const run = runExample(example);
    const query = new URL(run.url, "https://example.org").searchParams;
    assert.deepEqual(Object.fromEntries(query), Object.fromEntries(Object.entries(example.inputs).map(([k, v]) => [k, String(v)])));
    const parsed = parseInputs(run.schema, query);
    assert.ok(parsed.ok, `${example.href}: ${!parsed.ok && parsed.error}`);
    assert.deepEqual(runSchema(run.schema, parsed.values).outputs, run.run.outputs, `${example.href}: the link gives other results`);
  }
});

test("worked examples: every quoted result is finite, nothing warns, and the sanity check passes", () => {
  for (const example of examples) {
    const run = runExample(example);
    assert.deepEqual(run.run.warnings, [], `${example.href} warns`);
    assert.ok(example.results.length >= 1, example.href);
    for (const { key } of run.results) assert.ok(Number.isFinite(run.context.out(key)), `${example.href} ${key}`);
    assert.ok(run.steps.length >= 2 && run.steps.length <= 5, `${example.href}: 2 to 5 steps`);
    assert.ok(run.check.pass, `${example.href}: sanity check fails: ${run.check.text}`);
  }
});

test("worked examples: the rendered section shows each result as the calculator computes it", () => {
  for (const example of examples) {
    const run = runExample(example);
    const html = renderToStaticMarkup(createElement(WorkedExample, { run }));
    for (const result of run.results) {
      const expected = formatNumber(run.run.outputs[result.key] as number, result.digits);
      assert.ok(result.value.startsWith(expected), `${example.href} ${result.key}: ${result.value} vs ${expected}`);
      assert.ok(html.includes(result.value.replaceAll("&", "&amp;")), `${example.href}: ${result.value} not shown`);
    }
    assert.ok(html.includes(`href="${run.url.replaceAll("&", "&amp;")}"`), `${example.href}: no link with the inputs`);
  }
});

test("worked examples: plain voice, no filler, no hyphen for a minus sign", () => {
  for (const example of examples) {
    const text = textOf(example).toLowerCase();
    for (const word of FILLER) assert.ok(!text.includes(word), `${example.href}: "${word}"`);
    assert.ok(!/(^|[\s(=])-\d/.test(text), `${example.href}: a hyphen used as a minus sign`);
    // "I" only as a capital word on its own: symbols such as θi are not first person.
    const raw = textOf(example);
    assert.ok(!/(^|[\s"(])I\b/.test(raw) && !/\b(we|our|my)\b/.test(text), `${example.href}: first person`);
  }
});

test("formatNumber: significant figures, grouping, powers of ten and the minus sign", () => {
  assert.equal(formatNumber(0.0781234), "0.0781");
  assert.equal(formatNumber(588.6), "589");
  assert.equal(formatNumber(13624.1, 5), "13\u2009624");
  assert.equal(formatNumber(406000), "4.06 × 10⁵");
  assert.equal(formatNumber(-13.2), "−13.2");
  assert.equal(formatNumber(2e-5), "2.00 × 10⁻⁵");
  assert.equal(formatNumber(0), "0");
});
