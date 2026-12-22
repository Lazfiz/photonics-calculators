/**
 * Every calculator away from its defaults (review 2026-12, extreme inputs), through the schema that its page and the API
 * share: each input at zero and at three points inside its range, and each pair of inputs at a pair of its range ends.
 * tests/api-schemas.test.ts covers each input alone at its own ends.
 *
 * What must hold: nothing throws; a null output has a warning that says why; a transmittance, reflectance, or slope or
 * output efficiency outside 0–100 % has a warning.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { gapReflectionFactor } from "../src/physics/fiber-optics/gaussian-coupling";
import { eyeSafeTrain } from "../src/physics/laser-safety/pulse-train";
import { T_MAX } from "../src/physics/laser-safety/eye-exposure-limits";
import { outputDegreeOfPolarization } from "../src/physics/polarization/stokes";
import { blockingFilterResponse, staggeredDesignWavelengths, staggeredStackCount } from "../src/physics/thin-film/edge-filter";
import { solarProtectionDesign } from "../src/physics/thin-film/solar-protection";
import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";
import type { CalculatorSchema } from "../src/schemas/types";

type Inputs = Record<string, number>;

/** Outputs that are a share of the incoming light or power. */
const SHARE = /transmi(ttance|ssion)|reflectance|(slope|output|optical|conversion) efficiency/i;
/** Their names match, but they are differences or not a share of the input. */
const NOT_A_SHARE = /error|excess|change|difference|loss|per /i;

function cases(schema: CalculatorSchema): Inputs[] {
  const { inputs } = schema;
  const out: Inputs[] = [];
  for (const x of inputs) {
    const inside = x.min > 0 && x.max / x.min > 100
      ? [0.25, 0.5, 0.75].map((t) => x.min * (x.max / x.min) ** t)
      : [0.25, 0.5, 0.75].map((t) => x.min + t * (x.max - x.min));
    if (x.min < 0 && x.max > 0) inside.push(0);
    for (const v of inside) out.push({ [x.key]: v });
  }
  // One corner per pair, all four in turn, so every input meets both ends of its neighbours.
  let corner = 0;
  for (let i = 0; i < inputs.length; i++) {
    for (let j = i + 1; j < inputs.length; j++) {
      const c = corner++ % 4;
      out.push({ [inputs[i].key]: c & 1 ? inputs[i].max : inputs[i].min, [inputs[j].key]: c & 2 ? inputs[j].max : inputs[j].min });
    }
  }
  return out;
}

function problems(schema: CalculatorSchema): string[] {
  const found = new Map<string, string>();
  for (const inputs of cases(schema)) {
    const at = `${schema.href} ${JSON.stringify(inputs)}`;
    const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
    if (!parsed.ok) continue; // rejected with a message
    let result;
    try {
      result = runSchema(schema, parsed.values);
    } catch (e) {
      found.set("throws", `${at} throws ${String(e)}`);
      continue;
    }
    if (result.warnings.length > 0) continue;
    for (const o of schema.outputs) {
      const v = result.si[o.key];
      if (v === null) found.set(o.key, `${at}: ${o.key} is null without a warning`);
      else if (o.unit === "%" && SHARE.test(o.label) && !NOT_A_SHARE.test(o.label) && !(v >= -1e-9 && v <= 1 + 1e-9)) {
        found.set(o.key, `${at}: ${o.key} = ${v / o.toSI} % without a warning`);
      }
    }
  }
  return [...found.values()];
}

test("extreme inputs: no exception, no unexplained null, no unexplained share outside 0–100 %", () => {
  assert.deepEqual(schemas.flatMap(problems), []);
});

test("edge filters: indices almost equal need millions of stacks, which are counted and not built", () => {
  // Before the review this input built the whole list and ran out of memory.
  const nH = 1.45000008, nL = 1.45;
  const band = { nH, nL, nSub: 1.52, uvFrom: 300e-9, uvTo: 400e-9, irFrom: 720e-9, irTo: 1300e-9, uvPairs: 8, irPairs: 10 };
  const solar = solarProtectionDesign(band);
  assert.ok(solar.tooBig && !solar.ready && solar.irStacks > 1e7);
  assert.equal(solar.irCentres.length, 0);
  const r = blockingFilterResponse({
    type: "short-pass", nH, nL, nSub: 1.52, nInc: 1, blockFrom: 750e-9, blockTo: 1200e-9, passFrom: 420e-9, passTo: 680e-9, periods: 1,
  });
  assert.ok(r.tooBig && r.stacks > 1e6 && r.centres.length === 0 && r.results === null);
  for (const n of [1.5, 1.6, 2, 2.35]) {
    assert.equal(staggeredDesignWavelengths("long-pass", 400e-9, 700e-9, n, 1.45).length, staggeredStackCount(400e-9, 700e-9, n, 1.45));
  }
});

test("rounding at the ends of a range doesn't blank a result", () => {
  // Zero gap: the sum of the passes is 1 for every index; rounding above 1 made the loss NaN.
  for (let n = 1; n <= 2; n += 0.0005) assert.ok(gapReflectionFactor(1.447, n, 0, 1550e-9, 5.2e-6) <= 1, `n = ${n}`);
  // The longest pulse width, 30 000 s in ns, is still inside the range of the exposure limits.
  assert.equal(eyeSafeTrain(T_MAX * 1e9, 0, 1).tau, T_MAX);
  // Near crossed polarizers S0 is a small difference, so I_p/S0 may round above 1.
  assert.equal(outputDegreeOfPolarization([5e-9, 5.0000001e-9, 0, 0], 1), 1);
  assert.ok(Number.isNaN(outputDegreeOfPolarization([1e-13, 1e-13, 0, 0], 1)));
});

test("the elasto-optic switch takes 0 or 1 only", () => {
  for (const href of ["/fiber-optics/bend-insensitive", "/fiber-optics/macro-bending-loss", "/fiber-optics/mode-field-diameter"]) {
    const schema = schemas.find((s) => s.href === href)!;
    assert.equal(parseInputs(schema, new URLSearchParams("elastoOptic=0.5")).ok, false, href);
    for (const v of ["0", "1"]) assert.equal(parseInputs(schema, new URLSearchParams(`elastoOptic=${v}`)).ok, true, href);
  }
});
