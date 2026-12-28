import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_DX, demoSingleBeam, formanPasses, mertz, phaseCorrectionDemo, synthesizeInterferogram, findZpd, relativeRmsError } from "../src/physics/spectroscopy/ftir-phase-correction";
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

test("Forman in 5 passes and Mertz on the synthetic spectrum of Chase 1982, Appl. Spectrosc. 36, 240", () => {
  // https://doi.org/10.1366/0003702824638430. Fig. 1 read at these points: background without bands, and phase error in rad. The bands at
  // 1250, 1780 and 3450 cm⁻¹ transmit the printed 10, 1 and 40 %; their width, 48 cm⁻¹ in absorbance, is read from the figure too.
  const background = [[500, 0], [640, 0.07], [700, 0.15], [770, 0.34], [830, 0.73], [870, 1.03], [930, 1.45], [1000, 1.76], [1060, 1.91],
    [1130, 1.97], [1200, 2.04], [1300, 2.3], [1400, 2.77], [1500, 3.07], [1600, 3.19], [1700, 3.23], [1800, 3.28], [1870, 3.22], [1950, 3.04],
    [2050, 2.75], [2130, 2.45], [2220, 2.11], [2310, 1.78], [2400, 1.54], [2500, 1.37], [2600, 1.26], [2750, 1.18], [3000, 1.11], [3250, 1.03],
    [3400, 1], [3600, 1.03], [3800, 1.06], [4000, 1.05], [4200, 0.95], [4400, 0.74], [4600, 0.5], [4800, 0.32], [5000, 0.18], [5500, 0]];
  const phase = [[500, -0.31], [700, -0.42], [900, -0.58], [1100, -0.73], [1300, -0.85], [1500, -0.91], [1650, -0.9], [1800, -0.83], [2000, -0.65],
    [2200, -0.42], [2400, -0.13], [2600, 0.2], [2800, 0.53], [3000, 0.81], [3200, 1.01], [3400, 1.16], [3600, 1.23], [3800, 1.235], [4000, 1.18],
    [4200, 1.1], [4400, 1], [4600, 0.92], [4800, 0.91], [5000, 0.91]];
  const curve = (p: number[][]) => {
    const slope = p.map((_, i) => (i === 0 || i === p.length - 1 ? 0 : (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0])));
    return (s: number) => {
      const i = p.findIndex((q) => q[0] > s) - 1;
      if (i < 0) return s < p[0][0] ? p[0][1] : p[p.length - 1][1];
      const h = p[i + 1][0] - p[i][0], t = (s - p[i][0]) / h, u = 1 - t;
      return u * u * (1 + 2 * t) * p[i][1] + t * t * (3 - 2 * t) * p[i + 1][1] + h * t * u * (u * slope[i] - t * slope[i + 1]);
    };
  };
  const bkg = curve(background), phi = curve(phase);
  const absorbance = (s: number) => [[1250, 1], [1780, 2], [3450, -Math.log10(0.4)]].reduce((a, [c, A]) => a + A / (1 + ((s - c) / 24) ** 2), 0);
  const truth = (s: number) => bkg(s) * 10 ** -absorbance(s);
  const zero = 512, r = { I: synthesizeInterferogram(truth, phi, DEMO_DX, zero, 4096), zero, dx: DEMO_DX }; // his 4608 points, 512 before the centre
  /** Largest error in % of the background, as his Eq. 4, from 1000 to 4800 cm⁻¹. */
  const worst = (sp: { sigma: number[]; B: number[] }) =>
    100 * Math.max(...sp.sigma.map((s, k) => (s >= 1000 && s <= 4800 ? Math.abs(sp.B[k] - truth(s)) / bkg(s) : 0)));

  // "Less than 0.18 %" with about 500 points or more, a cosine weight and several passes; one pass is not enough (Fig. 10).
  for (const M of [256, 512]) assert.ok(worst(formanPasses(r, zero, M)) < 0.18, `±${M}: ${worst(formanPasses(r, zero, M))} %`);
  assert.ok(worst(formanPasses(r, zero, 256, 1)) > 0.5);
  assert.ok(worst(formanPasses(r, zero, 16)) > 2, "31 points are too few"); // Fig. 4A
  // Mertz with a ramp over ±512: 0.9 % at most (Figs. 6A and 11A). Only the size is compared: his error is largest near 1500 and 4800 cm⁻¹,
  // while the phase of his Fig. 1B puts it near 2500 cm⁻¹, both here and from −φ′/(2πMΔx).
  const m = mertz(r, zero, 512), rel = (s: number) => { const k = Math.round(s / m.sigma[1]); return (m.B[k] - truth(m.sigma[k])) / truth(m.sigma[k]); };
  assert.ok(Math.abs(worst(m) - 0.89) < 0.1, `${worst(m)} %`);
  for (const s of [2200, 2500, 2800, 3100, 4000, 4300]) {
    const ramp = -(phi(s + 30) - phi(s - 30)) / 60 / (2 * Math.PI * 512 * DEMO_DX);
    assert.ok(Math.abs(rel(s) - ramp) < 7e-4, `${s} cm⁻¹: ${rel(s)} vs ${ramp}`);
  }
});

test("Forman in 5 passes beats one pass on the page's spectrum for every M", () => {
  for (const M of [16, 33, 64, 128, 256, 512]) {
    const { errors } = phaseCorrectionDemo({ N: 4096, M, eps: 0.3, phi0: 0.5, phi2: 1, noisePct: 0 });
    assert.ok(errors.forman5 < 0.4 * errors.forman, `±${M}: ${errors.forman5} vs ${errors.forman}`);
  }
});
