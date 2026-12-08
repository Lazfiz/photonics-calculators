import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_DX, demoSingleBeam, mertz, phaseCorrectionDemo, synthesizeInterferogram, findZpd, relativeRmsError } from "../src/physics/spectroscopy/ftir-phase-correction";
import { createRng, gaussian } from "../src/physics/random";

// phaseCorrectionDemo is the pipeline the phase-correction page and its API schema share (moved out of the page).
// Reference: Griffiths & de Haseth, Fourier Transform Infrared Spectrometry, 2nd ed. (2007), ch. 4: a record with the
// ZPD on a sample and no phase error needs no correction, so the "uncorrected" real transform already reproduces the spectrum.
test("demo step is one HeNe wavelength: Nyquist 1/(2 dx) = 7901 cm-1", () => {
  assert.ok(Math.abs(1 / (2 * DEMO_DX) - 7901.4) < 0.1);
});

test("no phase error and no noise: ZPD at sample 0 and every method reproduces the spectrum to a few percent", () => {
  const r = phaseCorrectionDemo({ N: 4096, M: 128, eps: 0, phi0: 0, phi2: 0, noisePct: 0 });
  assert.equal(r.shift, 0);
  for (const e of Object.values(r.errors)) assert.ok(e < 0.03, `error ${e}`);
  assert.ok(r.phaseRms < 0.05);
});

test("the demo equals the explicit pipeline the page used before (seed 1, defaults)", () => {
  const N = 4096, M = 128, nNeg = N + 8;
  const phi = (s: number) => 2 * Math.PI * s * 0.3 * DEMO_DX + 0.5 + 1 * ((s - 2000) / 2000) ** 2;
  const clean = synthesizeInterferogram((s) => demoSingleBeam(s), phi, DEMO_DX, nNeg, N);
  const peak = Math.max(...clean.map(Math.abs));
  const rng = createRng(1);
  const record = { I: clean.map((v) => v + (0.01 / 100) * peak * gaussian(rng)), zero: nNeg, dx: DEMO_DX };
  const z = findZpd(record);
  const expected = relativeRmsError(mertz(record, z, M), (s) => demoSingleBeam(s));
  const r = phaseCorrectionDemo({ N, M, eps: 0.3, phi0: 0.5, phi2: 1, noisePct: 0.01, seed: 1 });
  assert.equal(r.errors.mertz, expected);
});

test("±M need not be a power of two: M = 100 and 200 (the page's field takes 16–512; bug hunt 2026-12)", async () => {
  // Before, P = 2M went straight to a radix-2 FFT, which throws for M = 100: the page fell to its error boundary and the
  // API threw. Against the known truth: with no phase error every method reproduces the spectrum to a few percent and the
  // estimated phase is 0; with the default errors (ε 0.3, φ₀ 0.5, φ₂ 1) the estimated phase is within 0.05 rad of the true
  // one and Mertz and Forman correct most of the error, as at M = 128.
  for (const M of [100, 200]) {
    const clean = phaseCorrectionDemo({ N: 4096, M, eps: 0, phi0: 0, phi2: 0, noisePct: 0 });
    for (const [k, e] of Object.entries(clean.errors)) assert.ok(e < 1e-5, `M ${M} ${k}: ${e}`);
    assert.ok(clean.phaseRms < 1e-12, `M ${M} phase ${clean.phaseRms}`);
    const r = phaseCorrectionDemo({ N: 4096, M, eps: 0.3, phi0: 0.5, phi2: 1, noisePct: 0 });
    assert.ok(r.phaseRms < 0.05, `M ${M} phase ${r.phaseRms}`);
    // Uncorrected ≈ 2 %; the correction removes over three quarters of it.
    assert.ok(r.errors.none > 0.015, `M ${M}: uncorrected ${r.errors.none}`);
    for (const k of ["mertz", "forman"] as const) assert.ok(r.errors[k] < 0.25 * r.errors.none, `M ${M} ${k} ${r.errors[k]}`);
  }
  // Through the API (M = 100, which threw before): 1/(2MΔx) = 1/(200 · 632.8e-7 cm) = 79.0139 cm⁻¹.
  const { schemas } = await import("../src/schemas");
  const { parseInputs, runSchema } = await import("../src/schemas/run");
  const s = schemas.find((x) => x.href === "/spectroscopy/phase-correction")!;
  const p = parseInputs(s, new URLSearchParams("doubleSided=100"));
  assert.ok(p.ok);
  const out = runSchema(s, p.values).outputs;
  assert.ok(Math.abs((out.phaseResolution as number) - 79.0139) < 1e-3);
  assert.ok(Number.isFinite(out.errorForman as number) && Number.isFinite(out.errorMertz as number));
});
