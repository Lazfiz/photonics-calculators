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

/** A run of one page's example, and everything it says. */
function told(href: string) {
  const run = runExample(findExample(href)!);
  return { out: run.context.out, inputs: run.context.inputs, text: [findExample(href)!.scenario, ...run.steps, run.check.text].join(" ").replace(/\s/g, " ") };
}

// docs/audit/review-2026-12.md: a number in the text that didn't follow from the formula or the case it stands with.
test("worked examples: the numbers in the text follow from the formula beside them", () => {
  const airy = told("/imaging/airy-disk");
  const coefficient = Number(/\(([\d.]+) λ \/ NA\)/.exec(airy.text)![1]);
  assert.equal(formatNumber((coefficient * 488) / 0.9), formatNumber(airy.out("fwhm")));

  // 8/θ² is 75.1 dBi for the 0.5 mrad half-angle, not for the 1 mrad full angle entered.
  const link = told("/free-space-comms/link-budget");
  const half = Number(/half-angle of ([\d.]+) mrad/.exec(link.text)![1]);
  assert.ok(Math.abs(10 * Math.log10(8 / (half * 1e-3) ** 2) - link.out("txGain")) < 1e-9);

  // One sample per 633 nm fringe: Nyquist is 1/(2 × 633 nm) = 7899 cm⁻¹. Both zero crossings would give twice that.
  const ftir = told("/spectroscopy/ftir-resolution");
  assert.match(ftir.text, /one sample per fringe of its 633 nm HeNe/);
  assert.ok(Math.abs(1 / (2 * 633e-7) - (ftir.inputs.spectralRange as number)) < 1);
  assert.match(ftir.text, /half the 20\.0 kHz sample rate/);

  // 3.50 is halfway between orders in both grating directions (tests/spatial-light-modulators-dmd-diffraction: 23, 23, 16, 16 %).
  assert.match(told("/spatial-light-modulators/dmd-diffraction").text, /splits among the four orders/);

  const oval = told("/fiber-optics/birefringence-fiber");
  const times = Number(/about (\d+) times more birefringent/.exec(oval.text)![1]);
  assert.ok(Math.abs(times / (4e-4 / oval.out("geometricB")) - 1) < 0.02, `${times}`);
});

test("worked examples: bend-insensitive compares the two mode fields at one wavelength, where both are single-mode", () => {
  const { out, inputs, text } = told("/fiber-optics/bend-insensitive");
  assert.ok((inputs.wavelength as number) > out("designCutoff") && (inputs.wavelength as number) > out("smfCutoff"));
  assert.ok(text.includes(`at 1550 nm is ${formatNumber(out("designMfd1550"))} µm, against ${formatNumber(out("smfMfd1550"))} µm`), text);
  assert.ok(!text.includes("1310 nm"));
});
