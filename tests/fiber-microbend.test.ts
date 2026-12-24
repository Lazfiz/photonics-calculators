import test from "node:test";
import assert from "node:assert/strict";

import { besselJ, besselY01 } from "../src/physics/math";
import { lp01Mode, modeFieldRadius, vNumber } from "../src/physics/fiber-optics/macro-bending-loss";
import {
  claddingMismatch, criticalPeriod, gaussianMicrobendLoss, peakTiltLoss, sinusoidalMicrobendLoss,
} from "../src/physics/fiber-optics/microbend";
import { lp01Field } from "../src/physics/fiber-optics/step-index-modes";

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

const smf = { a: 4.1e-6, n1: 1.44937, NA: 0.1246 };
const lambda = 1550e-9;
const n2 = Math.sqrt(smf.n1 ** 2 - smf.NA ** 2);
const kn = ((2 * Math.PI) / lambda) * n2;

test("critical period: LP01–radiation beat length", () => {
  // Session-18 review (PR #43): ≈ 0.76 mm for a = 4.1 µm, NA 0.12, n₁ 1.468 at 1550 nm. Hand check with
  // Rudolph–Neumann W = 1.1428V − 0.996 and δ ≈ W²/(2a²kn₂): Λc = 2π/δ.
  const f = { a: 4.1e-6, n1: 1.468, NA: 0.12 };
  const V = vNumber(f, lambda);
  const W = 1.1428 * V - 0.996;
  const knf = ((2 * Math.PI) / lambda) * Math.sqrt(f.n1 ** 2 - f.NA ** 2);
  assertRel(criticalPeriod(f, lambda), (2 * Math.PI) / ((W * W) / (2 * f.a ** 2 * knf)), 5e-3, "Λc hand");
  assertRel(criticalPeriod(f, lambda), 0.76e-3, 5e-3, "Λc review");
  assertRel(criticalPeriod(smf, lambda), 0.6579e-3, 1e-3, "Λc SMF-28-like");
});

test("Gaussian closed form equals a numerical sum over plane-wave radiation modes", () => {
  // α = (kn)² Σ_m |⟨m|x|ψ₀⟩|² Φ_c(Δβ_m), Φ_c = (πC²/2) δ(Δβ − ν) for c = C sin νz. With plane waves
  // e^{ik·r}/2π and Δβ = δ + k²/(2kn), the δ-function leaves the ring |k| = k* = √(2kn(ν − δ)) with
  // density kn dφ: α = (kn)³ (πC²/2) ∫₀^{2π} |X(k*, φ)|² dφ. X is evaluated here by 2-D quadrature.
  const w = modeFieldRadius(smf, lambda);
  const delta = claddingMismatch(smf, lambda);
  const norm = Math.sqrt(2 / (Math.PI * w * w));
  for (const period of [0.3e-3, 0.5e-3]) {
    const nu = (2 * Math.PI) / period;
    const kStar = Math.sqrt(2 * kn * (nu - delta));
    const A = 20e-9;
    const C = A * nu * nu;
    // X(k, φ) = (1/2π) ∫∫ x ψ₀ e^{−i k·r} dx dy (imaginary, odd in x); midpoint rule on ±4w.
    const N = 200;
    const h = (8 * w) / N;
    let ring = 0;
    const phis = 16;
    for (let p = 0; p < phis; p++) {
      const phi = (2 * Math.PI * (p + 0.5)) / phis;
      const kx = kStar * Math.cos(phi);
      const ky = kStar * Math.sin(phi);
      let re = 0;
      let im = 0;
      for (let i = 0; i < N; i++) {
        const x = -4 * w + (i + 0.5) * h;
        for (let j = 0; j < N; j++) {
          const y = -4 * w + (j + 0.5) * h;
          const g = x * norm * Math.exp(-(x * x + y * y) / (w * w));
          re += g * Math.cos(kx * x + ky * y);
          im -= g * Math.sin(kx * x + ky * y);
        }
      }
      const X2 = ((re * re + im * im) * h ** 4) / (4 * Math.PI ** 2);
      ring += (X2 * 2 * Math.PI) / phis;
    }
    const expected = kn ** 3 * ((Math.PI * C * C) / 2) * ring;
    assertRel(gaussianMicrobendLoss(smf, lambda, A, period), expected, 1e-4, `Λ = ${period * 1e3} mm`);
  }
});

test("coupling normalization reproduces Marcuse's tilt loss", () => {
  // Integrating α/((kn)² πC²/2) over ν at fixed curvature amplitude C gives Σ_m |X_m|² = ⟨x²⟩ = w²/4.
  // A kink of angle θ (c = θ δ(z), flat spectrum θ²) then loses (kn θ)² w²/4 = (π n w θ/λ)², the small-angle
  // form of Marcuse's tilt loss T = exp(−(π n₂ w θ/λ)²), Bell Syst. Tech. J. 56, 703 (1977).
  const w = modeFieldRadius(smf, lambda);
  const delta = claddingMismatch(smf, lambda);
  const C = 1;
  const rho = (nu: number) => gaussianMicrobendLoss(smf, lambda, C / (nu * nu), (2 * Math.PI) / nu) / (kn * kn * (Math.PI / 2));
  const top = delta + 40 / (kn * w * w);
  const n = 20000;
  const h = (top - delta) / n;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += rho(delta + (i + 0.5) * h) * h;
  assertRel(sum, (w * w) / 4, 1e-6, "Σ|X|²");
  const theta = 1e-3;
  assertRel(kn * kn * theta * theta * sum, ((Math.PI * n2 * w * theta) / lambda) ** 2, 1e-6, "tilt loss");
});

/** Simpson's rule on [0, L] with n (even) intervals. */
function simpson(f: (x: number) => number, L: number, n: number) {
  const h = L / n;
  let sum = f(0) + f(L);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * f(i * h);
  return (sum * h) / 3;
}

/** α = (π²/2)(kn)³ C² H'(k*)² with H' from a numerical Hankel transform of a radial field ψ(r) (unnormalized). */
function alphaByQuadrature(psi: (r: number) => number, rMax: number, period: number, A: number) {
  const nu = (2 * Math.PI) / period;
  const kStar = Math.sqrt(2 * kn * (nu - claddingMismatch(smf, lambda)));
  const power = 2 * Math.PI * simpson((r) => psi(r) ** 2 * r, rMax, 20000);
  const dH = -simpson((r) => psi(r) * besselJ(1, kStar * r) * r * r, rMax, 20000) / Math.sqrt(power);
  return ((Math.PI ** 2) / 2) * kn ** 3 * (A * nu * nu) ** 2 * dH * dH;
}

test("ring formula: the Hankel-transform form matches the Gaussian closed form", () => {
  // Checks (π²/2)(kn)³C²H'² (header) independently of the Lommel algebra, using the Gaussian mode.
  const w = modeFieldRadius(smf, lambda);
  for (const period of [0.2e-3, 0.5e-3]) {
    const expected = alphaByQuadrature((r) => Math.exp(-((r / w) ** 2)), 8 * w, period, 20e-9);
    assertRel(gaussianMicrobendLoss(smf, lambda, 20e-9, period), expected, 1e-8, `Gaussian Λ = ${period * 1e3} mm`);
  }
});

/**
 * The first-order loss in the frame of the bent fibre: a straight fibre whose n² gains 2n² x C sin(νz), C = Aν². The source is
 * then spread over the mode, half amplitude k²n²C r ψ(r) cos φ, instead of sitting on the core boundary, ½k²NA²A ψ(a) cos φ.
 * Both drive the same field, so the losses differ by the square of the overlaps with the regular field u(r) of order 1.
 */
function bentFrameLoss(f: typeof smf, lam: number, A: number, period: number) {
  const mode = lp01Mode(vNumber(f, lam)), k = (2 * Math.PI) / lam, nu = (2 * Math.PI) / period;
  const nClad = Math.sqrt(f.n1 ** 2 - f.NA ** 2), b = k * nClad + claddingMismatch(f, lam) - nu;
  const Q = f.a * Math.sqrt((k * f.n1) ** 2 - b * b), G = f.a * Math.sqrt((k * nClad) ** 2 - b * b);
  // u = J₁(Qρ) in the core and c₁J₁(Gρ) + c₂Y₁(Gρ) outside, matched in value and slope at ρ = 1 (Wronskian 2/(πρ)).
  const u1 = besselJ(1, Q), d1 = Q * besselJ(0, Q) - u1, [y0, y1] = besselY01(G), j1 = besselJ(1, G);
  const dj = G * besselJ(0, G) - j1, dy = G * y0 - y1;
  const c1 = (Math.PI / 2) * (u1 * dy - d1 * y1), c2 = (Math.PI / 2) * (d1 * j1 - u1 * dj);
  const u = (rho: number) => (rho < 1 ? besselJ(1, Q * rho) : c1 * besselJ(1, G * rho) + c2 * besselY01(G * rho)[1]);
  const g = (rho: number) => (rho <= 1 ? f.n1 : nClad) ** 2 * lp01Field(mode, rho) * u(rho) * rho * rho;
  const inside = simpson(g, 1, 400), outside = simpson((x) => (x === 0 ? nClad ** 2 * lp01Field(mode, 1) * u1 : g(1 + x)), 24, 6000);
  const spread = k * k * A * nu * nu * f.a ** 3 * (inside + outside), boundary = 0.5 * k * k * f.NA ** 2 * A * f.a * lp01Field(mode, 1) * u1;
  return sinusoidalMicrobendLoss(f, lam, A, period) * (spread / boundary) ** 2;
}

test("loss with the core in the radiation field: the bent-fibre frame gives the same", () => {
  // The frames differ by small terms that grow with ν/β: 0.01 % at 0.62 mm, 0.25 % at 0.5 mm, 5 % at 0.2 mm.
  for (const [period, tol] of [[0.2e-3, 0.06], [0.3e-3, 0.02], [0.5e-3, 0.003], [0.62e-3, 0.001]]) {
    assertRel(bentFrameLoss(smf, lambda, 20e-9, period), sinusoidalMicrobendLoss(smf, lambda, 20e-9, period), tol, `Λ = ${period * 1e3} mm`);
  }
  const f = { a: 2.2e-6, n1: 1.46, NA: 0.13 };
  assertRel(bentFrameLoss(f, 1000e-9, 20e-9, 0.4e-3), sinusoidalMicrobendLoss(f, 1000e-9, 20e-9, 0.4e-3), 0.002, "second fibre");
});

test("loss with the core in the radiation field: summed over all periods it is the loss of a sharp kink", () => {
  // A kink of angle θ excites every ν alike and sheds (k n θ)² ⟨x²⟩. The cos φ fields of a single-mode fibre are all radiation, so
  // ∫ α dν at a fixed curvature amplitude C is (k n)² (πC²/2) ⟨x²⟩, with ⟨x²⟩ = ½ ∫ψ² r³ dr/∫ψ² r dr of the exact mode.
  const mode = lp01Mode(vNumber(smf, lambda));
  const x2 = (0.5 * simpson((r) => lp01Field(mode, r) ** 2 * r ** 3, 30, 20000) * smf.a ** 2) / simpson((r) => lp01Field(mode, r) ** 2 * r, 30, 20000);
  const delta = claddingMismatch(smf, lambda);
  const rho = (nu: number) => sinusoidalMicrobendLoss(smf, lambda, 1 / (nu * nu), (2 * Math.PI) / nu) / (kn * kn * (Math.PI / 2));
  // ν = δ/(1 − t): the loss falls faster than 1/ν² at large ν.
  const sum = simpson((t) => (t === 0 || t > 0.985 ? 0 : (rho(delta / (1 - t)) * delta) / (1 - t) ** 2), 1, 8000);
  assertRel(sum, x2, 0.002, "Σ|X|² = ⟨x²⟩");
});

test("microbend golden values and domain edges", () => {
  // Gaussian, Λ = 0.5 mm, A = 20 nm, hand evaluation: kn = 5.8535e6 /m, w = 5.042 µm (w⁶ = 1.6431e-32 m⁶),
  // δ = 9550.75 /m, ν = 12566.4 /m, s = 3015.6 /m, C = Aν² = 3.1583 /m, kn w² s = 0.44874:
  // (π/8) · 1.1740e27 · 1.6431e-32 · 9.9747 · 3015.6 · e^(−0.44874) = 0.1455 /m (0.632 dB/m).
  assertRel(gaussianMicrobendLoss(smf, lambda, 20e-9, 0.5e-3), 0.1455, 2e-3, "α Gaussian");
  // Step fibre (U = 1.55157, W = 1.37152, Q = 2.2095, G = 0.7703): 0.6086 /m (2.643 dB/m), 4.2× the Gaussian value; 0.2697 /m
  // with plane waves in the cladding instead of the fibre's own radiation field.
  assertRel(sinusoidalMicrobendLoss(smf, lambda, 20e-9, 0.5e-3), 0.6086, 2e-3, "α step fibre");
  // Loss scales as A².
  assertRel(sinusoidalMicrobendLoss(smf, lambda, 40e-9, 0.5e-3) / sinusoidalMicrobendLoss(smf, lambda, 20e-9, 0.5e-3), 4, 1e-12, "A²");
  // Peak tilt (k n₂ w A ν/2)²: 5.8535e6 · 5.042e-6 · 20e-9 · 12566.4 / 2 = 3.709e-3, squared 1.376e-5.
  assertRel(peakTiltLoss(smf, lambda, 20e-9, 0.5e-3), 1.376e-5, 2e-3, "peak tilt");
  const Lc = criticalPeriod(smf, lambda);
  for (const loss of [sinusoidalMicrobendLoss, gaussianMicrobendLoss]) {
    assert.equal(loss(smf, lambda, 20e-9, Lc * 1.001), 0);
    assert.equal(loss(smf, lambda, 0, 0.5e-3), 0);
    assert.equal(loss(smf, lambda, 20e-9, Infinity), 0);
    assert.ok(Number.isNaN(loss(smf, lambda, -1e-9, 0.5e-3)));
    assert.ok(Number.isNaN(loss(smf, lambda, 20e-9, 0)));
    assert.ok(Number.isNaN(loss(smf, 1e-3, 20e-9, 0.5e-3)), "V below MIN_V");
  }
  assert.ok(Number.isFinite(lp01Mode(vNumber(smf, lambda)).U));
});
