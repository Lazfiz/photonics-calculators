import test from "node:test";
import assert from "node:assert/strict";

import { johnsonNoise, noiseEquivalentPower, responsivity, shotNoiseCurrent, specificDetectivity } from "../src/physics/detectors/noise";
import {
  GRADING_EXPONENT,
  TRANSIT_FACTOR,
  combinedBandwidth,
  depletionWidth,
  diffusionBandwidth,
  diffusionResponse,
  driftFraction,
  junctionCapacitance,
  photodiodeBandwidth,
  rcBandwidth,
  rcFilteredNoise,
  transitBandwidth,
  twoCarrierBandwidth,
} from "../src/physics/detectors/photodiode-rc";
import { closedLoopMagnitude, singlePoleClosedLoop, tiaBandwidth, tiaFilteredNoise, tiaButterworthCf } from "../src/physics/detectors/tia";
import { darkCurrentRatio, intrinsicDensityRatio } from "../src/physics/detectors/dark-current";
import { abs as cabs } from "../src/physics/complex";
import { siliconAbsorption } from "../src/physics/materials/silicon-absorption";

const close = (actual: number, expected: number, rel: number, msg = "") =>
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${msg} ${actual} vs ${expected}`);

const kB = 1.380649e-23;

test("NEP and D*: 10 nA dark current, 50 Ω at 300 K, 0.8 A/W, 1 Hz, 1 mm² (nep page defaults)", () => {
  // Hand calculation: 2qI = 3.2044e-27 A²/Hz, 4kT/R = 3.313558e-22 A²/Hz, i_n = 1.820327e-11 A,
  // NEP = i_n/0.8 = 2.275409e-11 W, D* = √(0.01 cm² × 1 Hz)/NEP = 4.39481e9 Jones.
  const i = Math.hypot(shotNoiseCurrent(10e-9, 1), johnsonNoise(50, 300, 1).i);
  close(i, 1.820327e-11, 1e-6);
  const nep = noiseEquivalentPower(i, 0.8);
  close(nep, 2.275409e-11, 1e-6);
  close(specificDetectivity(0.01, 1, nep), 4.39481e9, 1e-5);
  // Gain M divides the NEP; D* is independent of B when the noise is white.
  close(noiseEquivalentPower(i, 0.8, 10), nep / 10, 1e-12);
  close(specificDetectivity(0.01, 100, noiseEquivalentPower(i * 10, 0.8)), 4.39481e9, 1e-5);
  assert.ok(Number.isNaN(noiseEquivalentPower(i, 0)));
});

test("responsivity ηqλ/(hc): η = 0.7 at 850 nm gives 0.4799 A/W; detectivity page D* = 2.668e9 Jones", () => {
  // hc/q = 1239.84198 nm·eV, so ℛ = 0.7 × 850/1239.84198 = 0.479900 A/W.
  close(responsivity(0.7, 850e-9), 0.7 * 850 / 1239.84198, 1e-8);
  // Detectivity page: 1 nA, 1 MHz, 293 K, 50 Ω, 1 mm²: i_n = √(3.2044e-22 + 3.23624e-16) = 1.79896e-8 A,
  // spectral NEP = i_n/(ℛ·√B) = 3.74862e-11 W/√Hz, D* = √0.01/NEP = 2.6677e9 Jones (ROADMAP 2.668e9).
  const i = Math.hypot(shotNoiseCurrent(1e-9, 1e6), johnsonNoise(50, 293, 1e6).i);
  const nep = noiseEquivalentPower(i, responsivity(0.7, 850e-9));
  close(specificDetectivity(0.01, 1e6, nep), 2.6677e9, 1e-4);
});

test("junction capacitance C_j0/(1 + V_R/V_bi)^m: 10 pF, 0.6 V, 5 V abrupt gives 3.273 pF and 810.4 MHz with 60 Ω", () => {
  // Sze & Ng ch. 2. 1 + 5/0.6 = 9.3333, √ = 3.05505, 10/3.05505 = 3.27327 pF; 1/(2π·60 Ω·3.27327 pF) = 810.38 MHz.
  close(junctionCapacitance(10, 5, 0.6, GRADING_EXPONENT.abrupt), 3.27327, 1e-5);
  close(rcBandwidth(60, junctionCapacitance(10e-12, 5, 0.6, 0.5)), 810.38e6, 1e-5);
  // Linearly graded: 9.3333^(−1/3) × 10 = 4.74957 pF. Zero bias returns C_j0; negative bias is out of the model.
  close(junctionCapacitance(10, 5, 0.6, GRADING_EXPONENT.graded), 4.74957, 1e-5);
  assert.equal(junctionCapacitance(10, 0, 0.6, 0.5), 10);
  assert.ok(Number.isNaN(junctionCapacitance(10, -1, 0.6, 0.5)));
});

test("transit-time factor 0.443 is the root of sin x/x = 1/√2 and the quadrature sum tracks the exact response", () => {
  // Bisection on |sin x/x| = 1/√2 for x in (0.5, 2.5); f·τ = x/π.
  let a = 0.5, b = 2.5;
  for (let k = 0; k < 100; k++) { const m = (a + b) / 2; if (Math.sin(m) / m > Math.SQRT1_2) a = m; else b = m; }
  close(TRANSIT_FACTOR, a / Math.PI, 1e-7);
  // Photodiode-speed defaults: 10 pF/mm², 1 mm², 50 Ω → 318.31 MHz; ε_r = 11.9 → W = 10.536 µm; v = 1e5 m/s → 4.204 GHz.
  close(rcBandwidth(50, 10e-12), 318.3099e6, 1e-6);
  const W = depletionWidth(1e-5, 11.9);
  close(W, 11.9 * 8.8541878188e-12 / 1e-5, 1e-12);
  close(transitBandwidth(1e5, W), 4.20393e9, 1e-5);
  // Independent check of 1/f² = 1/f_RC² + 1/f_tr² (Bowers & Burrus 1987): scan |sinc(πfτ)|/√(1 + (f/f_RC)²) for its
  // −3 dB point. With f_tr = f_RC the exact value is 0.6828·f_RC against 0.7071: the approximation is within 4 %.
  for (const ratio of [0.3, 1, 3]) {
    const tau = TRANSIT_FACTOR / ratio;
    const H = (f: number) => Math.abs(Math.sin(Math.PI * f * tau) / (Math.PI * f * tau)) / Math.hypot(1, f);
    let lo = 1e-6, hi = 10;
    for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (H(m) > Math.SQRT1_2) lo = m; else hi = m; }
    close(combinedBandwidth(1, ratio), lo, 0.04, `ratio ${ratio}`);
  }
  close(combinedBandwidth(1, 1), Math.SQRT1_2, 1e-12);
});

test("diffusion tail: Si 850 nm (α 534 cm⁻¹), W 10.54 µm, L 35 µm, D 36 cm²/s: drift share 53.7 %, −3 dB at 13.60 MHz", () => {
  const alpha = 5.34e4, W = 10.54e-6, L = 35e-6, D = 36e-4;
  // Hand calculation (Gärtner 1959): αW = 0.562836, e^−αW = 0.569591, αL = 1.869;
  // (1 − 0.569591)/(1 − 0.569591/2.869) = 0.430409/0.801467 = 0.537026.
  close(driftFraction(alpha, W, L), 0.537026, 1e-5);
  // Independent finite-difference solution of D·p'' − (1/τ + iω)·p = −α·e^(−αx), p = 0 at the depletion edge and 30 L
  // below it (200 000 nodes, current from a second-order one-sided p'), normalised to the Gärtner DC current.
  const fd = [
    { f: 1e6, re: 0.92999435, im: -0.10239109 },
    { f: 1e9, re: 0.55731113, im: -0.01918023 },
  ];
  for (const { f, re, im } of fd) {
    const h = diffusionResponse(f, alpha, W, L, D);
    close(h.re, re, 1e-6, `re at ${f}`);
    close(h.im, im, 2e-5, `im at ${f}`);
  }
  // The same solver gives |H| = 0.7071067 at the returned corner.
  const f3 = diffusionBandwidth(alpha, W, L, D);
  close(f3, 13.6023e6, 1e-5);
  close(cabs(diffusionResponse(f3, alpha, W, L, D)), Math.SQRT1_2, 1e-10);
  // Limits: DC is 1; at high frequency only the drift plateau is left; no substrate (L = 0) or a short L leaves the
  // drift share above 1/√2 and no diffusion corner.
  close(diffusionResponse(0, alpha, W, L, D).re, 1, 1e-15);
  close(cabs(diffusionResponse(1e15, alpha, W, L, D)), 0.537026, 1e-4);
  assert.equal(driftFraction(alpha, W, 0), 1);
  close(driftFraction(alpha, W, 1e-6), 0.937132, 1e-5);
  assert.equal(diffusionBandwidth(alpha, W, 1e-6, D), Infinity);
  assert.ok(Number.isNaN(driftFraction(0, W, L)));
  // A drift share 1e-7 below 1/√2 puts the corner beyond the 16-decade scan: Infinity ("none"), not NaN.
  let lo = 1e-6, hi = 1e-4;
  for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (driftFraction(alpha, m, L) < Math.SQRT1_2 - 1e-7) lo = m; else hi = m; }
  assert.equal(diffusionBandwidth(alpha, lo, L, D), Infinity);
});

test("photodiode-speed defaults: total −3 dB of both drifting carriers, the substrate diffusion and the RC at 1 mm² (13.46 MHz at 50 Ω)", () => {
  // Page defaults: 850 nm Si (Green 2008 α = 53 399.7 m⁻¹), W = ε₀·11.9/(10 pF/mm²) = 10.5365 µm, L 35 µm, D 36 cm²/s.
  const alpha = siliconAbsorption(850e-9), W = depletionWidth(1e-5, 11.9), L = 35e-6, D = 36e-4;
  close(driftFraction(alpha, W, L), 0.536916, 1e-5);
  close(diffusionBandwidth(alpha, W, L, D), 13.5900e6, 1e-5);
  // Independent check: Simpson integration over W of the currents of electrons (1.05e5 m/s, back to the lit n side) and
  // holes (8.4e4 m/s, across), plus the diffusing electrons as a sheet crossing W, with its own root search.
  const carriers = { returnVelocity: 1.05e5, crossingVelocity: 8.4e4 };
  const fTransit = twoCarrierBandwidth(alpha, W, 1.05e5, 8.4e4);
  close(fTransit, 4.727289245e9, 1e-8);
  for (const [R, f3] of [[50, 13.4604625e6], [1000, 6.63222947e6], [1e4, 1.30758133e6]]) {
    close(photodiodeBandwidth({ alpha, width: W, diffusionLength: L, diffusivity: D, ...carriers, fRC: rcBandwidth(R, 10e-12) }), f3, 1e-7, `R ${R}`);
  }
  // Without a substrate (L = 0) and with f_RC = f_tr the exact response falls at 0.6773·f_tr, 4 % below the 1/√2 of the quadrature sum.
  close(photodiodeBandwidth({ alpha, width: W, diffusionLength: 0, diffusivity: D, ...carriers, fRC: fTransit }) / fTransit, 0.677314779, 1e-7);
});

test("two-carrier transit limit: light through the other side, GaInAs, and the limits of uniform generation and of one sheet", () => {
  // Same independent integration. Swapping the sides swaps which carrier has the long way.
  const W = depletionWidth(1e-5, 11.9);
  close(twoCarrierBandwidth(2e5, W, 1.05e5, 8.4e4), 4360687928.41, 1e-8);
  close(twoCarrierBandwidth(2e5, W, 8.4e4, 1.05e5), 5080968964.05, 1e-8);
  close(twoCarrierBandwidth(1.16e6, 2.7e-6, 6.5e4, 4.8e4), 9256183391.35, 1e-8);
  // α → 0 with equal speeds: 0.5533·v/W. All light absorbed at the surface: one sheet crosses W, the root of sin x/x = 1/√2.
  close(twoCarrierBandwidth(1, 1e-5, 1e5, 1e5), 0.5533e10, 1e-4);
  close(twoCarrierBandwidth(1e10, 1e-5, 1e5, 1e5), transitBandwidth(1e5, 1e-5), 1e-4);
});

test("RC-filtered Johnson noise 4kTR·f_c·atan(B/f_c) tends to √(kT/C) = 20.35 µV (1 kΩ, 10 pF, 300 K)", () => {
  const S = 4 * kB * 300 * 1e3; // V²/Hz
  const fc = rcBandwidth(1e3, 10e-12);
  close(Math.sqrt(rcFilteredNoise(S, fc, 1e15)), Math.sqrt(kB * 300 / 10e-12), 1e-6);
  close(Math.sqrt(kB * 300 / 10e-12), 20.3518e-6, 1e-5);
  // Bandwidth page default Δf = 1 MHz: trapezoid integral of S/(1 + (f/f_c)²) over 0…1 MHz.
  let sum = 0;
  const n = 20000;
  for (let k = 0; k <= n; k++) { const f = (k / n) * 1e6; sum += (k === 0 || k === n ? 0.5 : 1) * S / (1 + (f / fc) ** 2); }
  close(rcFilteredNoise(S, fc, 1e6), sum * (1e6 / n), 1e-8);
  close(Math.sqrt(rcFilteredNoise(S, fc, 1e6)), 4.06768e-6, 1e-5);
  assert.equal(rcFilteredNoise(S, fc, 0), 0);
});

test("single-pole closed loop: A₀ = 1000, GBW = 1 MHz, β = 0.01 gives 90.91 V/V and 11.00 kHz (Franco ch. 6)", () => {
  const cl = singlePoleClosedLoop(1000, 1e6, 0.01);
  close(cl.gain, 1000 / 11, 1e-12);
  close(cl.bandwidth, 11000, 1e-12);
  close(cl.openLoopBandwidth, 1000, 1e-12);
  // The magnitude is down by √2 at the closed-loop bandwidth; β = 0 is the open loop.
  close(closedLoopMagnitude(1000, 1e6, 0.01, 11000), (1000 / 11) / Math.SQRT2, 1e-12);
  close(closedLoopMagnitude(1000, 1e6, 0, 1000), 1000 / Math.SQRT2, 1e-12);
});

test("TIA: √(GBW/2πR_F·C_S) = 3.989 MHz for 1 GHz, 1 MΩ, 10 pF; the Butterworth C_F gives that −3 dB point (SBOA122)", () => {
  const gbw = 1e9, rf = 1e6, cs = 10e-12;
  const f0 = tiaBandwidth(gbw, rf, cs);
  close(f0, 3.98942e6, 1e-5);
  const cf = tiaButterworthCf(gbw, rf, cs);
  close(cf, Math.sqrt(cs / (Math.PI * rf * gbw)), 0.005); // large-loop-gain limit
  // Independent check: full closed loop V_o/I = −Z_F·A/(1 + A + jωC_S·Z_F), A = 2π·GBW/(jω), Z_F = R_F/(1 + jωR_F·C_F).
  const T = (f: number) => {
    const w = 2 * Math.PI * f;
    // Multiply through by jω(1 + jωR_F·C_F): V_o/I = −R_F·2π·GBW / [(jω + 2π·GBW)(1 + jωR_F·C_F) − ω²·C_S·R_F].
    const re = 2 * Math.PI * gbw - w * w * rf * cf - w * w * cs * rf;
    const im = w + 2 * Math.PI * gbw * w * rf * cf;
    return (2 * Math.PI * gbw) / Math.hypot(re, im);
  };
  let lo = 1e3, hi = 1e9;
  for (let k = 0; k < 200; k++) { const m = Math.sqrt(lo * hi); if (T(m) > Math.SQRT1_2) lo = m; else hi = m; }
  close(lo, f0, 1e-4);
  for (let k = 0; k <= 400; k++) assert.ok(T(1e4 * 1e4 ** (k / 400)) < 1.001, "no peaking");
});

test("TIA input noise through the Butterworth response 1/(1 + (f/f₀)⁴) and a post-filter B", () => {
  const p = { currentNoise: 5e-15, voltageNoise: 5e-9, feedbackR: 1e6, inputC: 10e-12, temperature: 300 };
  const f0 = tiaBandwidth(1e9, 1e6, 10e-12); // 3.98942 MHz
  const rms = (B: number) => { const r = tiaFilteredNoise(p, f0, B); return Math.sqrt(r.terms.total * r.enbw); };
  // Independent Simpson integral over ln f (1 Hz … B, 2e5 steps) of [i_n² + 4kT/R_F + (e_n/R_F)² + (e_n·2πf·C_S)²]/(1 + (f/f₀)⁴):
  // B = 100 MHz → 2.604620 nA; B = 1 THz → 2.652173 nA. Brick-wall SBOA122 eq. 13 to f₀ gave 1.46804 nA.
  close(rms(100e6), 2.604620e-9, 1e-6);
  close(rms(1e12), 2.652173e-9, 1e-6);
  // B → ∞, hand: ∫₀^∞ dx/(1+x⁴) = ∫₀^∞ x²/(1+x⁴) dx = π/(2√2) (G&R 3.241.2), so ENBW = 1.110721·f₀ = 4.431135 MHz and
  // i² = 1.66178e-26 · 4.431135e6 + (5e-9·2π·10e-12)² · 1.110721 · f₀³ = 7.0340e-18 A² → 2.65218 nA.
  close(tiaFilteredNoise(p, f0, Infinity).enbw, 4.431135e6, 1e-6);
  close(rms(Infinity), 2.65218e-9, 1e-5);
  // B ≪ f₀ (series branch): the brick-wall form with f² → B²/3 and ENBW → B.
  const low = tiaFilteredNoise(p, f0, 1e3);
  close(low.enbw, 1e3, 1e-9);
  close(low.terms.capacitive, (5e-9 * 2 * Math.PI * 10e-12) ** 2 * 1e6 / 3, 1e-9);
  close(low.terms.johnson, 1.656779e-26, 1e-6); // 4kT/R_F
  assert.ok(Number.isNaN(tiaFilteredNoise({ ...p, feedbackR: 0 }, f0, 1e8).terms.total));
  assert.ok(Number.isNaN(tiaFilteredNoise(p, 0, 1e8).enbw));
});

test("dark current: generation ∝ n_i roughly doubles from 300 to 310 K in Si (E_g = 1.12 eV); diffusion ∝ n_i²", () => {
  // Hand: (310/300)^1.5 = 1.05042; E_g/2k = 6498.6 K; 1/310 − 1/300 = −1.07527e-4 K⁻¹; exp(0.698770) = 2.01126 → 2.1127.
  close(darkCurrentRatio(310, 300, 1.12, "generation"), 2.11267, 1e-4);
  close(darkCurrentRatio(310, 300, 1.12, "diffusion"), 2.11267 ** 2, 1e-4);
  assert.equal(intrinsicDensityRatio(300, 300, 1.12), 1);
  assert.ok(Number.isNaN(darkCurrentRatio(0, 300, 1.12, "generation")));
});
