import test from "node:test";
import assert from "node:assert/strict";

import {
  actuatorPitch, andrewsApertureFactor, aoResidualVariance, apertureParameter, beamWanderDiffractionFactor, beamWanderLossDb, beamWanderVariance,
  beamWanderVarianceDiffracting, diversityOutage, diversityThreshold, fieldStopFraction, fieldStopHalfAngle, hardApertureFactor,
  dmFittingVariance, fittingErrorVariance, friedParameter, sphericalFriedParameter, gammaGammaCdf, gammaGammaParameters, greenwoodFrequency, irradianceCorrelation,
  isoplanaticAngle, logIrradianceCorrelation, logIrradianceVariances, lognormalFadeProbability, rytovVariance,
  longExposureStrehl, scintillationIndex, servoLagVariance, sphericalRytovVariance, strehlRatio, uncorrectedPhaseVariance, weakApertureFactor,
} from "../src/physics/free-space-comms/turbulence";
import scintillation from "../src/schemas/free-space-comms/scintillation";
import { runSchema } from "../src/schemas/run";
import { beamRadius } from "../src/physics/free-space-comms/pointing-loss";
import { besselJ, besselK, integrateTanhSinh, lnGamma } from "../src/physics/math";
import { covarianceIntegral } from "../scripts/gen-irradiance-covariance";

const close = (actual: number, expected: number, rel: number, msg = "") =>
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${msg} ${actual} vs ${expected}`);

const lambda = 1550e-9;

test("r₀ and θ₀ agree with Fried's forms 0.185 λ^(6/5)(C_n²L)^(−3/5) and 0.314 r₀/h̄", () => {
  // Fried (1966) as quoted in Hardy, Adaptive Optics for Astronomical Telescopes: the constant 0.185 is rounded.
  const r0 = friedParameter(1e-14, lambda, 1000);
  close(r0, 0.185 * lambda ** 1.2 * (1e-14 * 1000) ** -0.6, 3e-3);
  close(r0, 0.07848, 1e-3); // hand: (0.423 · 1.6432e13 · 1e-14 · 1000)^(−3/5) = 69.51^(−0.6)
  // Spherical wave on a uniform path: weight (z/L)^(5/3) integrates to 3/8, so r₀ is (3/8)^(−3/5) = 1.8011× larger.
  close(sphericalFriedParameter(1e-14, lambda, 1000) / r0, 1.8011, 1e-4);
  // Uniform path: h̄ = (∫z^(5/3)dz / L)^(3/5) = (3/8)^(3/5) L, θ₀ = 0.314 r₀/h̄.
  close(isoplanaticAngle(1e-14, lambda, 1000), (0.314 * r0) / ((3 / 8) ** 0.6 * 1000), 2e-3);
});

test("Rytov variance and the unified plane-wave scintillation index (Andrews & Phillips 2005)", () => {
  // Hand: 1.23 · 1.7e-14 · k^(7/6) · L^(11/6), k^(7/6) = 5.1187e7, L^(11/6) = 10^5.5.
  close(rytovVariance(1.7e-14, lambda, 1000), 1.23 * 1.7e-14 * 5.1187e7 * 10 ** 5.5, 1e-4);
  // σ_R² = 1: exp(0.49/2.11^(7/6) + 0.51/1.69^(5/6)) − 1 = exp(0.20487 + 0.32935) − 1 = 0.7064.
  close(scintillationIndex(1, lambda, 1000), 0.7064, 1e-3);
  // Weak limit: σ_I² → σ_R²; strong limit: saturates at 1.
  close(scintillationIndex(1e-3, lambda, 1000), 1e-3, 2e-3);
  close(scintillationIndex(1e6, lambda, 1000), 1, 0.02);
  // Continuous across σ_R² = 1 (the old page jumped from 1 to 1.86 there).
  assert.ok(Math.abs(scintillationIndex(1.001, lambda, 1000) - scintillationIndex(0.999, lambda, 1000)) < 1e-3);
});

test("aperture averaging uses the Fresnel parameter d² = kD²/4L, not D/r₀", () => {
  const L = 1000, sr2 = 0.3;
  const point = scintillationIndex(sr2, lambda, L);
  // d² = 1: D = √(4L/k) = 2√(L/k).
  const D1 = 2 * Math.sqrt(L / ((2 * Math.PI) / lambda));
  // The published expression written out with d² = 1 (1 + 0.65d² = 1.65, 1 + 0.90d² = 1.9, 0.62d² = 0.62):
  const s = 0.3 ** 1.2;
  const expected = Math.expm1((0.49 * sr2) / (1.65 + 1.11 * s) ** (7 / 6) + (0.51 * sr2 * (1 + 0.69 * s) ** (-5 / 6)) / (1.9 + 0.62 * s));
  close(scintillationIndex(sr2, lambda, L, D1), expected, 1e-12);
  assert.ok(scintillationIndex(sr2, lambda, L, D1) < point);
  assert.ok(scintillationIndex(sr2, lambda, L, 10) < 1e-3 * point); // D ≫ Fresnel zone averages it out
});

test("log-normal fade probability: P(I < ⟨I⟩) = Φ(σ_ln/2)", () => {
  // σ_I² = e − 1 → σ_ln = 1 → Φ(0.5) = 0.691462 (normal table).
  close(lognormalFadeProbability(1, Math.E - 1), 0.691462, 1e-6);
  // F = 10^(−1) (−10 dB), σ_ln² = ln 2: Φ((−2.302585 + 0.346574)/0.832555) = Φ(−2.349412) = 0.009402.
  close(lognormalFadeProbability(0.1, 1), 0.009402, 1e-3);
});

test("adaptive optics: actuator pitch from the count, Hudgin fitting error at the FSO page defaults", () => {
  // Hand: N d² = πD²/4, so d = 0.1 m · √(π/508) = 0.1 · √0.0061842 = 7.8640 mm for 127 actuators over 10 cm.
  close(actuatorPitch(0.1, 127), 7.86399e-3, 1e-5);
  assert.equal(actuatorPitch(0.1, 1), 0.1 * Math.sqrt(Math.PI / 4));
  for (const bad of [0, 0.5, NaN]) assert.ok(Number.isNaN(actuatorPitch(0.1, bad)), `N = ${bad}`);
  // Defaults (Cn² 1e-14, 1550 nm, 1 km): r₀ = 78.483 mm; Hudgin JOSA 67, 393 (1977): 0.28 (d/r₀)^(5/3) =
  // 0.28 · 0.10020^(5/3) = 0.28 · 0.021616 = 0.0060525 rad² (Noll's fit with J = 127 gave 0.006643, 10 % higher).
  const r0 = friedParameter(1e-14, lambda, 1000);
  close(r0, 0.0784834, 1e-5);
  close(dmFittingVariance(actuatorPitch(0.1, 127), r0), 0.0060525, 1e-4);
});

test("adaptive optics: Noll variances, Greenwood servo lag without a D/r₀ factor, Parenti-Sasiela Strehl", () => {
  close(uncorrectedPhaseVariance(1, 1), 1.0299, 1e-12);
  close(fittingErrorVariance(100, 2, 1), 0.2944 * 100 ** (-Math.sqrt(3) / 2) * 2 ** (5 / 3), 1e-12);
  // f_G = 0.427 · 10 m/s / 0.1 m = 42.7 Hz; at f_3dB = f_G the servo variance is 1 rad² for any aperture.
  close(greenwoodFrequency(10, 0.1), 42.7, 1e-12);
  assert.equal(servoLagVariance(42.7, 42.7), 1);
  // Hand, residual 0.134 rad² at D = r₀: e^(−0.134) + (1 − e^(−0.134))/2 = 0.87459 + 0.06270 = 0.93730.
  close(strehlRatio(0.134, 1, 1), 0.9373, 1e-4);
  assert.equal(strehlRatio(0, 0.5, 1), 1);
});

test("Strehl ratio without correction: Fried's long-exposure integral", () => {
  // Independent script (SciPy quad): D/r₀ = 1, 1.274154, 4 and 10.
  for (const [ratio, expected] of [[1, 0.44474898365910165], [4, 0.052968901894803314], [10, 0.009391414185978119]]) {
    close(longExposureStrehl(ratio, 1), expected, 1e-11);
  }
  assert.equal(longExposureStrehl(1, Infinity), 1);
  close(longExposureStrehl(1e-3, 1), 1, 2e-5);
  // D ≫ r₀: 8 ∫₀^∞ t exp(−3.44 t^(5/3)) dt = (24/5) Γ(6/5) 3.44^(−6/5) = 1.000683 times (r₀/D)²; Fried defined r₀ to make it 1.
  close(longExposureStrehl(1e5, 1) * 1e10, 1.000683, 2e-5);
  assert.ok(Number.isNaN(longExposureStrehl(-1, 1)) && Number.isNaN(longExposureStrehl(1, 0)));
  // A loop that corrects nothing leaves this value, and a loop never makes it worse.
  for (const ratio of [0.1, 1, 10, 1000]) {
    const open = uncorrectedPhaseVariance(ratio, 1), none = longExposureStrehl(ratio, 1);
    assert.equal(strehlRatio(open, ratio, 1), none);
    for (const share of [0.99, 0.5, 0.1]) assert.ok(strehlRatio(share * open, ratio, 1) >= none, `D/r₀ ${ratio}, ${share}`);
  }
});

test("adaptive optics: a slow loop's residual is capped at the open-loop variance (|1 − H|² ≤ 1)", () => {
  // Page defaults with f_3dB = 10 Hz: C_n² 1e-14, 1550 nm, 1 km → r₀ = 7.85 cm (Fried 0.185 λ^(6/5)(C_n²L)^(−3/5), hand);
  // σ²_open = 1.0299 (10/7.85)^(5/3) = 1.542 rad²; f_G = 0.427·10/0.0785 = 54.4 Hz → (5.44)^(5/3) = 16.8 rad² uncapped.
  const r0 = friedParameter(1e-14, 1550e-9, 1000);
  close(r0, 0.0785, 1e-3);
  const open = uncorrectedPhaseVariance(0.1, r0);
  close(open, 1.542, 1e-3);
  const servo = servoLagVariance(greenwoodFrequency(10, r0), 10);
  assert.ok(servo > 16 && servo < 17.5);
  assert.equal(aoResidualVariance(fittingErrorVariance(127, 0.1, r0), servo, open), open);
  // A fast loop is untouched: 0.1 + 0.2 < 1.0299.
  close(aoResidualVariance(0.1, 0.2, 1.0299), 0.3, 1e-12);
});

test("all-regime aperture averaging reproduces a published worked example (arXiv:2607.12837 app. D.4)", () => {
  // σ_R² ≈ 2.4 at 750 m, d² = 3.5 for a 50.8 mm aperture: the point σ_I² ≈ 1.04 drops to ≈ 0.20.
  const point = logIrradianceVariances(2.4);
  const dish = logIrradianceVariances(2.4, 3.5);
  close(Math.expm1(point.x + point.y), 1.04, 0.01);
  close(Math.expm1(dish.x + dish.y), 0.20, 0.02);
  // d² = kD²/4L: D = 2√(L/k) gives 1.
  close(apertureParameter(lambda, 1000, 2 * Math.sqrt(1000 / ((2 * Math.PI) / lambda))), 1, 1e-12);
});

test("weak aperture averaging: the Gaussian-aperture integral, its D = 0 prefactors and Andrews' interpolation", () => {
  // At D = 0 the κ integral is ½|Γ(−5/6)| cos(5π/12) b^(5/6), so σ² = 8π²·0.033·½|Γ(−5/6)|cos(5π/12)·∫₀¹ b^(5/6) dξ · C_n²k^(7/6)L^(11/6):
  // ∫ξ^(5/6) = 6/11 gives the plane-wave 1.23 and ∫(ξ(1 − ξ))^(5/6) = B(11/6, 11/6) the spherical 0.496.
  const c = 8 * Math.PI ** 2 * 0.033 * 0.5 * (Math.exp(lnGamma(1 / 6)) / (5 / 6)) * Math.cos((5 * Math.PI) / 12);
  close(c * (6 / 11), 1.23, 2e-3);
  close(c * Math.exp(2 * lnGamma(11 / 6) - lnGamma(11 / 3)), 0.496, 2e-3);
  close(sphericalRytovVariance(1e-14, lambda, 1000) / rytovVariance(1e-14, lambda, 1000), 0.496 / 1.23, 1e-9);
  // Independent check: direct 2-D quadrature of the same integrals (1500 log-spaced κ × 400 ξ, scratch probe):
  // plane 0.4341 / 0.0552, spherical 0.5389 / 0.1451 at d² = 1 / 10.
  close(weakApertureFactor(1, "plane"), 0.4341, 1e-3);
  close(weakApertureFactor(10, "plane"), 0.0552, 2e-3);
  close(weakApertureFactor(1, "spherical"), 0.5389, 1e-3);
  close(weakApertureFactor(10, "spherical"), 0.1451, 1e-3);
  // Andrews (1992): [1 + 1.062 d²]^(−7/6) is within 12 % of the plane-wave integral for d² ≥ 1; at the page defaults
  // (1550 nm, 1 km, D = 10 cm: d² = 10.13) it gives 0.0564. His spherical 0.333 fit runs 25–33 % high at d² = 1–10.
  close(andrewsApertureFactor(apertureParameter(lambda, 1000, 0.1), "plane"), 0.0564, 2e-3);
  for (const d2 of [1, 3, 10, 30, 100]) close(andrewsApertureFactor(d2, "plane"), weakApertureFactor(d2, "plane"), 0.12);
  // Large apertures: A ∝ d^(−7/3).
  close(weakApertureFactor(1e4, "plane") / weakApertureFactor(1e3, "plane"), 10 ** (-7 / 6), 0.02);
  assert.equal(weakApertureFactor(0, "spherical"), 1);
});

test("hard circular aperture A: Mellin–Barnes limits (GR 6.574.2) and the comparison with the Gaussian aperture", () => {
  // Γ for negative non-integers by reflection; M_F from Gradshteyn & Ryzhik 6.574.2 with ν = μ = 1, λ = 3 − s;
  // M_w(s) = ½Γ(p − 1) cos(πp/2), p = (s − 8/3)/2, the Mellin transform of t^(−8/3)(1 − sin t²/t²) (continued).
  const gamma = (x: number): number => (x > 0 ? Math.exp(lnGamma(x)) : Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x)));
  const MF = (s: number) => (4 * gamma(3 - s) * gamma(s / 2)) / (2 ** (3 - s) * gamma(2 - s / 2) ** 2 * gamma(3 - s / 2));
  const Mw = (s: number) => 0.5 * gamma((s - 8 / 3) / 2 - 1) * Math.cos((Math.PI * (s - 8 / 3)) / 4);
  const I0 = Mw(1);
  close(I0, 0.4714915, 1e-6);
  for (const d2 of [1e-4, 1e-3, 1e-2]) {
    const d = Math.sqrt(d2);
    const small = 1 + (MF(-5 / 3) * d ** (5 / 3) - 0.25 * Mw(3) * d2 + (5 / 192) * Mw(5) * d2 * d2) / I0;
    close(hardApertureFactor(d2), small, 1e-7, `d² = ${d2}`);
  }
  for (const d2 of [1e3, 1e4, 1e6]) {
    const d = Math.sqrt(d2);
    close(hardApertureFactor(d2), ((MF(7 / 3) / 6) * d ** (-7 / 3) + (4 / Math.PI) * Mw(-2) * d ** -3) / I0, 2e-6, `d² = ${d2}`);
  }
  // Gaussian aperture exp(−x²/4) in the same variable: ∫x^(4/3) e^(−x²/4) dx = 2^(4/3) Γ(7/6), so A_hard/A_Gauss → 1.1298.
  close(MF(7 / 3) / (2 ** (4 / 3) * gamma(7 / 6)), 1.1298, 1e-4);
  close(hardApertureFactor(1e12) / weakApertureFactor(1e12, "plane"), 1.1298, 1e-3);
  // Independent normalisation: Churnside's hard-aperture fit A ≈ [1 + 1.07 d^(7/3)]^(−1) (Appl. Opt. 30, 1982 (1991))
  // has the large-d² coefficient 1/1.07 = 0.9346; the exact one is M_F(7/3)/(6 I₀) = 0.9336.
  close(hardApertureFactor(1e12) * 1e6 ** (7 / 3) * 1.07, 1, 2e-3); // d^(−3) term: 1e-4 relative at d = 1e6
  // Session 173 (two reviewers' quadrature): below the Gaussian aperture at d² = 1–30 (here 5–14 %), crossing near d² ≈ 77.
  close(hardApertureFactor(1), 0.413443, 1e-5); // also from the same quadrature with the integral-form besselJ
  for (const d2 of [1, 3, 10, 30]) {
    const r = hardApertureFactor(d2) / weakApertureFactor(d2, "plane");
    assert.ok(r > 0.85 && r < 0.96, `d² = ${d2}: ${r}`);
  }
  assert.ok(hardApertureFactor(70) < weakApertureFactor(70, "plane") && hardApertureFactor(100) > weakApertureFactor(100, "plane"));
  assert.equal(hardApertureFactor(0), 1);
  assert.ok(Number.isNaN(hardApertureFactor(-1)) && Number.isNaN(hardApertureFactor(NaN)));
});

test("gamma-gamma α, β (Al-Habash, Andrews & Phillips 2001) and the CDF against closed forms", () => {
  // σ_R² = 1, point receiver: α = 1/expm1(0.49/2.11^(7/6)) = 1/expm1(0.20505) = 4.3939, β = 1/expm1(0.51/1.69^(5/6)) = 2.5638.
  const ab = gammaGammaParameters(1);
  close(ab.alpha, 4.3939, 1e-3);
  close(ab.beta, 2.5638, 1e-3);
  // fade-probability defaults (C_n² 1e-15, 1550 nm, 1 km, point receiver): σ_R² = 0.01991, α/β = 103.2/98.5 (ROADMAP).
  const def = gammaGammaParameters(rytovVariance(1e-15, lambda, 1000));
  close(def.alpha, 103.2, 1e-3);
  close(def.beta, 98.5, 1e-3);
  // σ_I² = 1/α + 1/β + 1/(αβ) equals the scintillation index.
  close(1 / ab.alpha + 1 / ab.beta + 1 / (ab.alpha * ab.beta), scintillationIndex(1, lambda, 1000), 1e-12);
  // β = 1: P(I < t) = 1 − 2(αt)^(α/2) K_α(2√(αt))/Γ(α) (E[e^(−t/X)] for X ~ Γ(α, 1/α)).
  for (const [a, t] of [[4.3, 0.5], [4.3, 0.05], [2.5, 1.7], [30, 0.2]]) {
    const exact = 1 - (2 * (a * t) ** (a / 2) * besselK(a, 2 * Math.sqrt(a * t))) / Math.exp(lnGamma(a));
    close(gammaGammaCdf(t, a, 1), exact, 1e-6, `α=${a} t=${t}`);
  }
  // Deep fades: P → (αβt)^β Γ(α − β)/(Γ(α)Γ(β + 1)) as t → 0.
  close(gammaGammaCdf(1e-6, 4, 1.2), Math.exp(1.2 * Math.log(4 * 1.2 * 1e-6) + lnGamma(2.8) - lnGamma(4) - lnGamma(2.2)), 1e-4);
  // Direct integral of the PDF 2(αβ)^((α+β)/2) I^((α+β)/2 − 1) K_(α−β)(2√(αβI))/(Γ(α)Γ(β)).
  const [a, b, t] = [5.2, 2.1, 0.3];
  const pdf = (I: number) =>
    2 * Math.exp(((a + b) / 2) * Math.log(a * b) - lnGamma(a) - lnGamma(b) + ((a + b) / 2 - 1) * Math.log(I)) * besselK(a - b, 2 * Math.sqrt(a * b * I));
  close(gammaGammaCdf(t, a, b), integrateTanhSinh(pdf, 0, t), 1e-6);
  assert.equal(gammaGammaCdf(0, 4, 2), 0);
});

test("weak plane-wave irradiance correlation: table vs its integral, the 1.23 prefactor and the Fresnel scale", () => {
  const i0 = covarianceIntegral(0);
  close(8 * Math.PI ** 2 * 0.033 * i0, 1.23, 2e-3); // B_I(0) = σ_R²
  const fz = Math.sqrt(1000 / ((2 * Math.PI) / lambda)); // √(L/k)
  for (const r of [0.5, 1.23, 2.5]) {
    assert.ok(Math.abs(irradianceCorrelation(r * fz, lambda, 1000) - covarianceIntegral(r) / i0) < 2e-4, `r=${r}`);
  }
  assert.equal(irradianceCorrelation(0, lambda, 1000), 1);
  assert.equal(irradianceCorrelation(10 * fz, lambda, 1000), 0);
  // Decorrelated (first zero) near 1.75√(L/k) = 0.70√(λL).
  assert.ok(irradianceCorrelation(1.7 * fz, lambda, 1000) > 0 && irradianceCorrelation(1.8 * fz, lambda, 1000) < 0);
  // ln I correlation for log-normal branches: b = 0.5, σ_I² = 1 → ln 1.5/ln 2.
  close(logIrradianceCorrelation(0.5, 1), Math.log(1.5) / Math.log(2), 1e-12);
});

test("diversity outage: orthant probabilities, exact N = 2 combiners and iid log-normal sum tables for N ≥ 3", () => {
  const sI2 = 0.2;
  const median = Math.exp(-Math.log1p(sI2) / 2); // ln t = μ: each branch is below t with probability ½
  // Sheppard: P(Z₁ < 0, Z₂ < 0) = 1/4 + asin ρ/(2π) = 1/3 at ρ = ½; trivariate equicorrelated: 1/8 + 3 asin ρ/(4π) = 1/4.
  close(diversityOutage(median, 2, sI2, 0.5, "sc"), 1 / 3, 1e-6);
  close(diversityOutage(median, 3, sI2, 0.5, "sc"), 1 / 4, 1e-6);
  close(diversityOutage(0.3, 4, sI2, 0, "sc"), lognormalFadeProbability(0.3, sI2) ** 4, 1e-12);
  for (const c of ["sc", "egc", "mrc"] as const) close(diversityOutage(0.4, 1, sI2, 0, c), lognormalFadeProbability(0.4, sI2), 1e-9, c);
  // N = 2 EGC/MRC against brute-force conditioning (40 000-point trapezoid over ln I₁, scratch probe).
  close(diversityOutage(0.3, 2, 0.2, 0, "egc"), 4.22782e-7, 1e-5);
  close(diversityOutage(0.3, 2, 0.2, 0, "mrc"), 3.366994e-7, 1e-5);
  close(diversityOutage(0.4, 2, 0.1, 0.9, "mrc"), 2.525272e-5, 1e-5);
  // Fully correlated: no diversity, only the √N array gain for EGC and MRC.
  close(diversityOutage(0.5, 3, sI2, 1, "egc"), lognormalFadeProbability(0.5 / Math.sqrt(3), sI2), 1e-9);
  // √(ΣI²) ≥ ΣI/√N and ≥ max I, so the MRC outage never exceeds EGC's or SC's (the raw N ≥ 3 fit did at N = 3, 4).
  for (const n of [2, 3, 4]) {
    const mrc = diversityOutage(0.3, n, 0.3, 0.2, "mrc");
    assert.ok(mrc <= diversityOutage(0.3, n, 0.3, 0.2, "egc") && mrc <= diversityOutage(0.3, n, 0.3, 0.2, "sc"), `N=${n}`);
  }
  // The threshold inverts the outage.
  const t = diversityThreshold(1e-6, 2, sI2, 0.3, "egc");
  close(diversityOutage(t, 2, sI2, 0.3, "egc"), 1e-6, 1e-6);
  // N = 3 against brute-force nested quadrature (scratch probe: Σ of three log-normals by a 2-D trapezoid in the
  // branch deviates, 800² points, inside a 480-point trapezoid over Z₀; unchanged from 400² × 240).
  close(diversityOutage(0.4, 3, 0.3, 0.3, "egc"), 1.108841e-4, 1e-3);
  close(diversityOutage(0.4, 3, 0.3, 0.3, "mrc"), 8.13649e-5, 1e-3);
  close(diversityOutage(0.3, 3, 0.5, 0.7, "egc"), 2.66549e-3, 1e-3);
  close(diversityOutage(0.5, 3, 0.5, 0, "egc"), 1.08279e-3, 1e-3);
  close(diversityOutage(0.3, 3, 0.2, 0, "egc"), 2.89260e-12, 5e-3); // deep tail: table interpolation 4e-3
  // N = 3 EGC at its threshold vs a seeded Monte Carlo (2e5 runs at P = 1e-2, 1σ = 2.2e-4).
  let seed = 99;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (((x ^ (x >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
  const s = Math.sqrt(Math.log1p(0.3));
  const tE = diversityThreshold(1e-2, 3, 0.3, 0, "egc");
  let hits = 0;
  const runs = 200000;
  for (let k = 0; k < runs; k++) {
    let sum = 0;
    for (let i = 0; i < 3; i++) sum += Math.exp(-s * s / 2 + s * Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()));
    if (sum / Math.sqrt(3) < tE) hits++;
  }
  assert.ok(Math.abs(hits / runs - 1e-2) < 7e-4, `MC ${hits / runs}`);
});

test("diversity outage at small branch spread (σ_I² ≪ 1 or ρ → 1): brute force, MRC ≤ EGC margins, guards", () => {
  // Brute-force sum tables (scratch probe: σ/80 grid and step, linear interpolation, trapezoid over Z₀) at the
  // code's own 1e-3 thresholds; a 4e6-run Monte Carlo gave 9.72e-4 and 9.96e-4 (1σ = 1.6e-5). The tanh-sinh
  // version was off by up to 2× here (σ_b = 0.07: N = 8, σ_I² = 0.01, ρ = 0.5).
  close(diversityOutage(2.23827, 8, 0.01, 0.5, "egc"), 9.997487e-4, 1e-3);
  close(diversityOutage(0.42471, 3, 0.2, 0.99, "egc"), 9.999595e-4, 1e-3);
  // √(ΣI²) ≥ ΣI/√N (Cauchy–Schwarz): the MRC margin never exceeds the EGC margin.
  for (const n of [3, 4, 8]) for (const sI2 of [1e-4, 1e-3, 0.01, 0.1]) for (const rho of [0, 0.3, 0.9, 0.99]) {
    const mrc = diversityThreshold(1e-6, n, sI2, rho, "mrc");
    const egc = diversityThreshold(1e-6, n, sI2, rho, "egc");
    assert.ok(mrc >= egc * (1 - 1e-6), `N=${n} σ_I²=${sI2} ρ=${rho}: t_MRC ${mrc} < t_EGC ${egc}`);
  }
  // Tiny σ_I²: the table grid scales with σ, so the threshold still inverts the outage.
  for (const c of ["egc", "mrc"] as const) {
    const t = diversityThreshold(1e-6, 8, 1e-6, 0.5, c);
    close(diversityOutage(t, 8, 1e-6, 0.5, c), 1e-6, 1e-3, c);
  }
  assert.ok(Number.isNaN(diversityOutage(0.5, 3, 0.2, Number.NaN, "egc")));
  // Large branch spread (σ_b = 1.85–2.4): the table's top row once looped forever (r = ln(1 − e^0) = −∞).
  for (const sI2 of [1.36, 3]) {
    const p = diversityOutage(0.5, 3, sI2, 0, "mrc");
    assert.ok(p > 0 && p < 1 && p >= diversityOutage(0.45, 3, sI2, 0, "mrc"), `σ_I² = ${sI2}: ${p}`);
  }
});

test("beam wander: 2.42 C_n² L³ W₀^(−1/3) and the mean on-axis loss 10 log(1 + 2⟨r_c²⟩/W²)", () => {
  // ROADMAP defaults: C_n² = 1e-15, L = 1 km, W₀ = 2 cm: 2.42e-6 · 0.02^(−1/3) = 8.915e-6 m² (rms 2.99 mm).
  const v = beamWanderVariance(1e-15, 1000, 0.02);
  close(v, 8.915e-6, 1e-3);
  // 2.42 = 7.25/3, the collimated case of 7.25 C_n² L³ W₀^(−1/3) ∫₀¹ ξ² dξ (Andrews & Phillips 2005).
  close(7.25 / 3, 2.42, 2e-3);
  // W(L) = 2 cm · √(1 + (L/z_R)²), z_R = πW₀²/λ = 810.7 m → 3.176 cm; loss 10 log(1.01768) = 0.0761 dB.
  const W = beamRadius(0.02, lambda, 1000);
  close(W, 0.03176, 1e-3);
  close(beamWanderLossDb(v, W), 0.0761, 2e-3);
  assert.equal(beamWanderLossDb(0, W), 0);
});

test("numerics at the edges: huge α, β, the large-aperture asymptote, exact N = 3 bounds and the SC tail", () => {
  // α = β → ∞: I → 1, so P(I < ⟨I⟩) → ½ (Cn² 1e-18 over 1 m at 20 µm gives α ≈ 6e11; the old scan returned 0.0085).
  close(gammaGammaCdf(1, 6e11, 6e11), 0.5, 1e-5);
  assert.ok(Math.abs(gammaGammaCdf(1, 7e5, 7e5) - 0.5) < 1e-3);
  // d² → ∞, plane wave: A·d^(7/3) → (5/216)·4^(7/6)/(cos 75°·6/11) = 0.826351 (expanding the kernel to O(τ²)).
  const asym = ((5 / 216) * 4 ** (7 / 6)) / (Math.cos((5 * Math.PI) / 12) * (6 / 11));
  close(weakApertureFactor(1e6, "plane") * 1e7, asym, 1e-4);
  // N = 3, ρ = 0, σ_I² = 0.5, P = 1e-6: exact outage by conditioning on I₁ and the exact N = 2 result. The margins
  // are 5.752 dB (EGC) and 5.600 dB (MRC); the Fenton–Wilkinson fit used before gave 6.054 dB for both.
  const s = Math.sqrt(Math.log1p(0.5));
  const exact3 = (t: number, mrc: boolean) => {
    const zMax = (Math.log(mrc ? t : t * Math.sqrt(3)) + s * s / 2) / s;
    const f = (z: number) => {
      const i1 = Math.exp(-s * s / 2 + s * z);
      const t2 = mrc ? Math.sqrt(Math.max(0, t * t - i1 * i1)) : Math.max(0, (t * Math.sqrt(3) - i1) / Math.SQRT2);
      return t2 > 0 ? Math.exp(-z * z / 2) * diversityOutage(t2, 2, 0.5, 0, mrc ? "mrc" : "egc") : 0;
    };
    return integrateTanhSinh(f, Math.min(zMax - 8, -12), zMax) / Math.sqrt(2 * Math.PI);
  };
  for (const [c, margin] of [["egc", 5.752], ["mrc", 5.600]] as const) {
    const t = diversityThreshold(1e-6, 3, 0.5, 0, c);
    close(exact3(t, c === "mrc"), 1e-6, 2e-3, c);
    assert.ok(Math.abs(-10 * Math.log10(t) - margin) < 1e-3, `${c} margin ${-10 * Math.log10(t)}`);
  }
  // SC far below the median: the true value is 9e-56; the integral is only claimed to 1e-31 absolute (no Φ(−12) floor).
  assert.ok(diversityOutage(0.05, 2, 0.05, 0.5, "sc") < 1e-31);
});

test("beam wander with the diffracting beam: F = 3∫ξ²(1 + ((1 − ξ)L/z_R)²)^(−1/6)dξ", () => {
  // Two independent quadratures (session 183: a 4·10⁵-point log-grid sum and a reviewer's Simpson, n = 2·10⁴):
  // F = 0.97919 at the page defaults (W₀ 2 cm, 1550 nm, L 1 km: z_R = 810.73 m, L/z_R = 1.2335) and 0.73799 at 12.
  assert.equal(beamWanderDiffractionFactor(0), 1);
  close(beamWanderDiffractionFactor(1000 / 810.7336), 0.97919, 1e-5);
  close(beamWanderDiffractionFactor(12), 0.73799, 1e-5);
  // Far field: F → 3B(2/3, 3)(L/z_R)^(−1/3) = 2.025 (L/z_R)^(−1/3) (Berman, Chumak, Gorshkov, PRE 76, 056606 (2007),
  // eq. (14): I₁ → 27/40); it converges slowly (4.4 % low at L/z_R = 100, 0.2 % at 1e4).
  close(beamWanderDiffractionFactor(1e9) * 1e3, 2.025, 2e-3);
  assert.ok(Number.isNaN(beamWanderDiffractionFactor(-1)));
  // Defaults: 2.42 · 1e-14 · 1000³ · 0.02^(−1/3) = 8.9154e-5 m², times F = 8.7299e-5 m².
  close(beamWanderVarianceDiffracting(1e-14, 1000, 0.02, 1550e-9), 8.7299e-5, 1e-4);
});

test("field stop: Rayleigh's encircled energy without turbulence, Fried's r₀ normalisation and the large-angle series", () => {
  const D = 0.2;
  const theta = (v: number) => (v * lambda) / (Math.PI * D); // v = πDθ/λ
  // Born & Wolf §8.5.2: EE = 1 − J₀²(v) − J₁²(v); 83.8 % inside the first dark ring v = 3.8317.
  for (const v of [0.5, 1, 3.8317, 7.0156, 10, 50, 200, 1000, 5000]) {
    const exact = 1 - besselJ(0, v) ** 2 - besselJ(1, v) ** 2;
    assert.ok(Math.abs(fieldStopFraction(theta(v), D, lambda, Infinity) - exact) < 3e-6, `v = ${v}`);
  }
  close(fieldStopFraction(theta(3.8317), D, lambda, Infinity), 0.8378, 1e-4);
  // Fried (1966): 6.88 = 2[(24/5)Γ(6/5)]^(5/6), so 3.44 to 3 digits.
  close(0.5 * 6.88, ((24 / 5) * Math.exp(lnGamma(6 / 5))) ** (5 / 6), 1e-3);
  // Small angles: EE ≈ v²/4 · 8∫T s ds. For D ≫ r₀, with a = 3.44(D/r₀)^(5/3) and T ≈ (1 − 4s/π)e^(−a s^(5/3)):
  // 8∫T s ds = 4.8 Γ(6/5) a^(−6/5) − (32/π)(3/5) Γ(9/5) a^(−9/5) → (r₀/D)², the peak of a perfect aperture r₀.
  for (const r0 of [2e-3, 2e-4]) {
    const a = 3.44 * (D / r0) ** (5 / 3);
    const expected = 4.8 * Math.exp(lnGamma(6 / 5)) * a ** -1.2 - (32 / Math.PI) * 0.6 * Math.exp(lnGamma(9 / 5)) * a ** -1.8;
    close(fieldStopFraction(theta(1e-6), D, lambda, r0) / (1e-12 / 4), expected, 2e-5, `r₀ = ${r0}`);
    close(expected / (r0 / D) ** 2, 1, 2e-2);
  }
  // The large-angle series and the quadrature agree where the method switches (100 periods of J₁(2vs)).
  for (const r0 of [Infinity, 1, 0.2, 0.05, 0.01, 0.002]) {
    const a = r0 === Infinity ? 0 : 3.44 * (D / r0) ** (5 / 3);
    const th = theta((0.999 * 100 * Math.PI) / (a > 0 ? Math.min(1, (40 / a) ** 0.6) : 1));
    const q = fieldStopFraction(th, D, lambda, r0, "quadrature");
    assert.ok(Math.abs(q - fieldStopFraction(th, D, lambda, r0, "series")) < 3e-6, `r₀ = ${r0}`);
  }
  // Seeing-limited 1 − EE at large θ: Γ(11/6)/Γ(1/6) · 3.44 (λ/(πr₀θ))^(5/3) plus the aperture's 2/(πv).
  const r0 = 0.01;
  const th = 3e-3; // ≈ 19 λ/r₀, still the quadrature branch
  const tail = (Math.exp(lnGamma(11 / 6) - lnGamma(1 / 6)) * 3.44 * (lambda / (Math.PI * r0 * th)) ** (5 / 3)) + (2 * lambda) / (Math.PI ** 2 * D * th);
  close(1 - fieldStopFraction(th, D, lambda, r0), tail, 5e-3); // the next terms (s^(8/3), s^(10/3)) add ≈ 0.3 %
  // Inverse and edges.
  const t90 = fieldStopHalfAngle(0.9, D, lambda, 0.05);
  close(fieldStopFraction(t90, D, lambda, 0.05), 0.9, 1e-9);
  assert.ok(t90 > lambda / 0.05 && t90 < 3 * (lambda / 0.05)); // ≈ 1–3 λ/r₀ for D = 4 r₀
  assert.equal(fieldStopFraction(0, D, lambda, 0.05), 0);
  assert.ok(Number.isNaN(fieldStopFraction(-1e-3, D, lambda, 0.05)) && Number.isNaN(fieldStopFraction(1e-3, 0, lambda, 0.05)));
  assert.ok(Number.isNaN(fieldStopHalfAngle(1, D, lambda, 0.05)));
});

// Independent reference for the gamma-gamma CDF (verification 2026-11 M3: the earlier reference values came from a probe
// that called gammaGammaCdf itself). Termwise integration of the gamma-gamma density
// f(I) = 2(αβ)^((α+β)/2) I^((α+β)/2−1) K_{α−β}(2√(αβI)) / (Γ(α)Γ(β)) with K_ν = π(I_{−ν} − I_ν)/(2 sin νπ) and the
// power series of I_{±ν} (DLMF 10.27.4, 10.25.2) gives, with z = αβt,
//   P(I < t) = π/(sin((α−β)π) Γ(α)Γ(β)) · [S(β, α) − S(α, β)],  S(p, q) = Σ_k z^(p+k) / ((p+k) k! Γ(p−q+1+k)).
// Own Lanczos Γ here, no module code. The series cancels badly when α and β are both large (σ_R² < 1, D > 0), so that
// case uses the same closed form evaluated with 120-digit arithmetic (mpmath 1.4.1, hyp1f2): 5.93620952268256e-5.
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
function refGamma(x: number): number {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * refGamma(1 - x));
  const y = x - 1;
  let s = LANCZOS[0];
  for (let i = 1; i < 9; i++) s += LANCZOS[i] / (y + i);
  const t = y + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (y + 0.5) * Math.exp(-t) * s;
}
function refGammaGammaCdf(t: number, a: number, b: number): number {
  const z = a * b * t;
  const series = (p: number, q: number) => {
    let c = z ** p / refGamma(p - q + 1);
    let sum = c / p;
    for (let k = 1; k < 500; k++) {
      c *= z / (k * (p - q + k));
      sum += c / (p + k);
      if (Math.abs(c / (p + k)) < 1e-17 * Math.abs(sum)) break;
    }
    return sum;
  };
  return (Math.PI / (Math.sin(Math.PI * (a - b)) * refGamma(a) * refGamma(b))) * (series(b, a) - series(a, b));
}
/** α, β written out from Andrews & Phillips (2005), plane wave: σ_R² = 1.23 C_n² k^(7/6) L^(11/6), d² = kD²/(4L). */
function refAlphaBeta(cn2: number, L: number, D: number) {
  const k = (2 * Math.PI) / lambda;
  const s = 1.23 * cn2 * k ** (7 / 6) * L ** (11 / 6), d2 = (k * D * D) / (4 * L), s125 = s ** 1.2;
  const x = (0.49 * s) / (1 + 0.65 * d2 + 1.11 * s125) ** (7 / 6);
  const y = (0.51 * s * (1 + 0.69 * s125) ** (-5 / 6)) / (1 + 0.9 * d2 + 0.62 * d2 * s125);
  return { sigmaR2: s, alpha: 1 / Math.expm1(x), beta: 1 / Math.expm1(y) };
}

test("gamma-gamma CDF reference: the series closed form against 120-digit values (verification 2026-11 M3)", () => {
  // mpmath at 120 digits of the same closed form (hyp1f2): the double-precision series reproduces them where it is
  // well conditioned, so it can serve as the in-test reference below.
  const p = refAlphaBeta(1.7e-13, 1000, 0);
  close(p.alpha, 4.200212474, 1e-9);
  close(p.beta, 1.37695401, 1e-8);
  close(refGammaGammaCdf(10 ** -0.3, p.alpha, p.beta), 0.398917043094712, 1e-12);
  close(refGammaGammaCdf(0.1, p.alpha, p.beta), 0.071756257306162, 1e-12);
  const q = refAlphaBeta(1.7e-13, 1000, 0.1);
  close(refGammaGammaCdf(0.1, q.alpha, q.beta), 7.19470248615838e-8, 1e-10);
  // Γ: Γ(5) = 24, Γ(½) = √π
  close(refGamma(5), 24, 1e-13);
  close(refGamma(0.5), Math.sqrt(Math.PI), 1e-13);
});

test("scintillation page: gamma-gamma and log-normal fades at σ_R² ≥ 1 (independent closed-form reference)", () => {
  // 1550 nm, Cn² 1.7e-13, L 1 km, point receiver: σ_R² 3.385, α = 4.200, β = 1.377. Gamma-gamma fades against the
  // series reference above (no module code); log-normal fades from the review's double quadrature (three digits,
  // docs/audit/fable-p1-probes/lead/probe-scint.ts).
  const run = (cz: number, D: number, km = 1) => runSchema(scintillation, { wavelength: 1550, distance: km, cz, apertureDiameter: D });
  const ref = (cz: number, D: number, km: number, t: number) => {
    const { alpha, beta } = refAlphaBeta(cz, km * 1000, D);
    return refGammaGammaCdf(t, alpha, beta);
  };
  const strong = run(1.7e-13, 0);
  close(strong.si.rytovVariance as number, refAlphaBeta(1.7e-13, 1000, 0).sigmaR2, 1e-9);
  close(strong.si.rytovVariance as number, 3.3846, 1e-3);
  close(strong.si.fade3dBGammaGamma as number, ref(1.7e-13, 0, 1, 10 ** -0.3), 1e-9); // 0.398917
  close(strong.si.fade10dBGammaGamma as number, ref(1.7e-13, 0, 1, 0.1), 1e-9); // 0.0717563
  close(strong.si.fade3dB as number, 0.361, 3e-3);
  close(strong.si.fade10dB as number, 1.37e-2, 3e-3);
  assert.ok(strong.warnings.some((w) => w.includes("σ_R² ≥ 1") && w.includes("gamma-gamma")));
  // D = 10 cm: 0.0348066 / 7.19470e-8
  const ap = run(1.7e-13, 0.1);
  close(ap.si.fade3dBGammaGamma as number, ref(1.7e-13, 0.1, 1, 10 ** -0.3), 1e-9);
  close(ap.si.fade10dBGammaGamma as number, ref(1.7e-13, 0.1, 1, 0.1), 1e-9);
  // 5 km, point receiver, σ_R² 64.7 (α = 11.81, β = 1.008): 0.412031 / 0.101596
  const deep = run(1.7e-13, 0, 5);
  close(deep.si.fade3dBGammaGamma as number, ref(1.7e-13, 0, 5, 10 ** -0.3), 1e-9);
  close(deep.si.fade10dBGammaGamma as number, ref(1.7e-13, 0, 5, 0.1), 1e-9);
  // defaults: σ_R² = 0.338 < 1, no warning; the 120-digit value (the series cancels here)
  const weak = run(1.7e-14, 0.1);
  assert.equal(weak.warnings.length, 0);
  close(weak.si.fade3dBGammaGamma as number, 5.93620952268256e-5, 1e-8);
  // edge: the warning follows σ_R² = 1 (σ_R² is proportional to Cn²)
  const cnAt1 = 1.7e-14 / (weak.si.rytovVariance as number);
  assert.equal(run(cnAt1 * 0.999, 0.1).warnings.length, 0);
  assert.equal(run(cnAt1 * 1.001, 0.1).warnings.length, 1);
});
