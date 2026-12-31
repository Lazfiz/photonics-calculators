import test from "node:test";
import assert from "node:assert/strict";

import { phaseShiftAtDesign } from "../src/physics/thin-film/phase-shift-coating";
import { parseInputs, runSchema } from "../src/schemas/run";
import schema from "../src/schemas/thin-film/phase-shift-coating";

const close = (a: number, b: number, label: string) => assert.ok(Math.abs(a - b) < 1e-12, `${label}: ${a} vs ${b}`);

test("phase-shift coating: a substrate without absorption gives the results of a transparent one", () => {
  assert.deepEqual(phaseShiftAtDesign(1, 1.38, 1.52, 550e-9, 0.5, 0), phaseShiftAtDesign(1, 1.38, 1.52, 550e-9, 0.5));
  const p = phaseShiftAtDesign(1, 1.38, 1.52, 550e-9, 0.5);
  close(p.r12, (1.38 - 1.52) / (1.38 + 1.52), "r12");
  assert.ok(Object.is(p.r12Im, 0));
  close(p.R + p.T, 1, "R + T");
});

test("phase-shift coating: the two-surface sum with a complex r₁₂ gives the same r on a metal", () => {
  const [n1, nFilm, n, k] = [1, 1.39, 0.18, 3.64];
  for (const f of [0, 0.4, 1, 1.7, 3]) {
    const p = phaseShiftAtDesign(n1, nFilm, n, 589e-9, f, k);
    // r = (r₀₁ + z)/(1 + r₀₁z), z = r₁₂ e^(iπf).
    const c = Math.cos(Math.PI * f), s = Math.sin(Math.PI * f);
    const zr = p.r12 * c - p.r12Im * s, zi = p.r12 * s + p.r12Im * c;
    const ar = p.r01 + zr, br = 1 + p.r01 * zr, bi = p.r01 * zi;
    const norm = br * br + bi * bi;
    const re = (ar * br + zi * bi) / norm, im = (zi * br - ar * bi) / norm;
    close(p.R, re * re + im * im, `R at ${f}`);
    close(Math.cos(p.argR - Math.atan2(im, re)), 1, `arg r at ${f}`);
    close(p.R + p.T, 1, `R + T at ${f}: the film itself absorbs nothing`);
  }
  // Bare metal: R = ((1 − n)² + k²)/((1 + n)² + k²).
  close(phaseShiftAtDesign(1, 1.39, n, 589e-9, 0, k).R, ((1 - n) ** 2 + k * k) / ((1 + n) ** 2 + k * k), "bare metal");
});

test("phase-shift coating: the schema says that the substrate absorbs only when it does", () => {
  const warnings = (query: string) => {
    const parsed = parseInputs(schema, new URLSearchParams(query));
    if (!parsed.ok) throw new Error(parsed.error);
    return runSchema(schema, parsed.values).warnings.filter((w) => w.includes("substrate absorbs")).length;
  };
  assert.equal(warnings(""), 0);
  assert.equal(warnings("nSubstrate=0.18&kSubstrate=3.64"), 1);
});
