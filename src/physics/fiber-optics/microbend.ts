/**
 * Microbending loss of the LP01 mode of a step-index single-mode fibre whose axis is displaced
 * sinusoidally, f(z) = A sin(2πz/Λ). SI units: m in, power loss coefficient α in 1/m (P = P₀ e^(−αz)).
 * Model tier: textbook approximation (first-order perturbation, scalar fields, unbounded cladding).
 *
 * First-order coupled-mode theory (Marcuse, Theory of Dielectric Optical Waveguides, 2nd ed., 1991, ch. 3), worked out here
 * for the step fibre. The displaced core boundary changes n² by NA² A sin(νz) cos φ δ(r − a), ν = 2π/Λ. Its half with the lower
 * propagation constant b = β − ν drives a field ∝ cos φ in the fibre itself: J₁(qr) in the core, the outgoing wave H₁(gr) in
 * the cladding, q² = (k n₁)² − b², g² = (k n₂)² − b². The slope of that field jumps by k² NA² A ψ(a) at r = a, which with
 * Q = qa, G = ga, x J₁'(x) = x J₀(x) − J₁(x), and the power carried away by H₁ gives
 *   α = (k² NA² A a)² J₁(Q)² / (2 β N |D|²),   D = J₁(Q) G H₁'(G) − Q J₁'(Q) H₁(G),
 *   N = ∫ψ² dA/ψ(a)² = π a² (V²/U²) K₁²(W)/K₀²(W)   (exact LP01 field and β).
 * There is no loss for ν ≤ δ = β − k n₂: deformations longer than the critical period Λc = 2π/δ cannot phase-match any
 * radiation. tests/fiber-microbend checks α against the same loss worked out in the frame of the bent fibre (index
 * n²(1 + 2x f'') and a quadrature over the mode), and its sum over ν against the mode's ⟨x²⟩, the loss of a sharp kink.
 *
 * For comparison, Petermann's formula (Electron. Lett. 12, 107 (1976)): a Gaussian mode ψ ∝ exp(−r²/w²) (w: Marcuse's
 * mode-field radius) and plane waves in the cladding, as if there were no core, give the closed form
 *   α = (π/8) (k n₂)⁴ w⁶ C² s e^(−k n₂ w² s),   s = ν − δ,   C = Aν².
 * In a standard fibre at 1550 nm it is 4.2× low at Λ = 0.5 mm and 33× high at 0.2 mm.
 * Not included: discrete cladding modes (real spectra show resonances near Λc), the coating, random
 * deformation spectra, and the elasto-optic correction.
 */
import { DB_PER_E_FOLD, besselJ, besselKScaled01, besselY01 } from "../math";
import { lp01Mode, modeFieldRadius, vNumber, type Lp01Mode, type StepIndexFiber } from "./macro-bending-loss";
import { claddingIndex } from "./step-index-modes";

/** δ = β − k n₂ of LP01, 1/m. NaN outside the domain. */
export function claddingMismatch(f: StepIndexFiber, lambda: number, mode: Lp01Mode = lp01Mode(vNumber(f, lambda))): number {
  if (!Number.isFinite(mode.U) || mode.V !== vNumber(f, lambda)) return NaN;
  const k = (2 * Math.PI) / lambda;
  const kn2 = k * claddingIndex(f);
  const gamma2 = (mode.W / f.a) ** 2;
  const beta = Math.sqrt(kn2 * kn2 + gamma2);
  return gamma2 / (beta + kn2);
}

/** Critical deformation period Λc = 2π/(β − k n₂), m: the LP01–radiation beat length. */
export function criticalPeriod(f: StepIndexFiber, lambda: number, mode?: Lp01Mode): number {
  return (2 * Math.PI) / claddingMismatch(f, lambda, mode);
}

/** Shared domain checks; returns ν, s and k n₂, or a number (0 or NaN) when the loss is already decided. */
function phaseMatch(f: StepIndexFiber, lambda: number, A: number, period: number, mode: Lp01Mode) {
  const delta = claddingMismatch(f, lambda, mode);
  if (!Number.isFinite(delta) || !(A >= 0) || !Number.isFinite(A) || !(period > 0)) return NaN;
  if (period === Infinity || A === 0) return 0;
  const nu = (2 * Math.PI) / period;
  const s = nu - delta;
  if (s <= 0) return 0;
  return { nu, s, kn: ((2 * Math.PI) / lambda) * claddingIndex(f), C: A * nu * nu };
}

/**
 * Power loss coefficient α (1/m) of the exact LP01 mode for a sinusoidal axis displacement of amplitude A (m)
 * and period Λ (m), with the core in the radiation field (header). 0 for Λ ≥ Λc; NaN outside the domain.
 */
export function sinusoidalMicrobendLoss(
  f: StepIndexFiber,
  lambda: number,
  A: number,
  period: number,
  mode: Lp01Mode = lp01Mode(vNumber(f, lambda)),
): number {
  const p = phaseMatch(f, lambda, A, period, mode);
  if (typeof p === "number") return p;
  const { U, W, V } = mode;
  const k = (2 * Math.PI) / lambda;
  const beta = p.kn + claddingMismatch(f, lambda, mode);
  // k n₂ − b = s without cancellation. g² ≤ 0 would need a period below half a wavelength, which reflects instead of radiating.
  const g2 = p.s * (2 * p.kn - p.s);
  if (!(g2 > 0)) return 0;
  const G = f.a * Math.sqrt(g2);
  const Q = f.a * Math.sqrt(g2 + (k * f.NA) ** 2);
  const JQ = besselJ(1, Q);
  const slopeQ = Q * besselJ(0, Q) - JQ;
  const JG = besselJ(1, G);
  const [Y0, Y1] = besselY01(G);
  const re = JQ * (G * besselJ(0, G) - JG) - slopeQ * JG;
  const im = JQ * (G * Y0 - Y1) - slopeQ * Y1;
  const [K0, K1] = besselKScaled01(W);
  const norm = Math.PI * f.a ** 2 * ((V * K1) / (U * K0)) ** 2;
  return ((k * f.NA) ** 2 * A * f.a * JQ) ** 2 / (2 * beta * norm * (re * re + im * im));
}

/** Petermann's loss for a Gaussian mode of radius w = Marcuse's fit and plane waves in the cladding: (π/8)(kn)⁴ w⁶ C² s e^(−kn w² s). */
export function gaussianMicrobendLoss(
  f: StepIndexFiber,
  lambda: number,
  A: number,
  period: number,
  mode: Lp01Mode = lp01Mode(vNumber(f, lambda)),
): number {
  const w = modeFieldRadius(f, lambda);
  if (!Number.isFinite(w)) return NaN;
  const p = phaseMatch(f, lambda, A, period, mode);
  if (typeof p === "number") return p;
  return (Math.PI / 8) * p.kn ** 4 * w ** 6 * p.C ** 2 * p.s * Math.exp(-p.kn * w * w * p.s);
}

/**
 * Fraction of power a single tilt of the steepest slope Aν would shed, (k n₂ w A ν/2)² (Marcuse 1977,
 * small-angle). First-order theory needs it ≪ 1; NaN outside the domain.
 */
export function peakTiltLoss(f: StepIndexFiber, lambda: number, A: number, period: number): number {
  const w = modeFieldRadius(f, lambda);
  if (!Number.isFinite(w) || !(A >= 0) || !(period > 0)) return NaN;
  const kn = ((2 * Math.PI) / lambda) * claddingIndex(f);
  return ((kn * w * A * 2 * Math.PI) / period / 2) ** 2;
}

/** First-order coupled-mode theory needs both the peak tilt loss and the loss per period well below this. */
export const FIRST_ORDER_LIMIT = 0.1;

export interface MicrobendSummary {
  V: number;
  /** Petermann's Gaussian-mode loss, dB/m. */
  gaussian: number;
  /** max(peak tilt loss, loss per period): first-order theory needs it below FIRST_ORDER_LIMIT. */
  firstOrder: number;
  /** Loss of the step fibre, dB per metre of deformed fibre. */
  dBPerMetre: number;
  /** dBPerMetre over `length`, dB. */
  total: number;
  /** Critical period Λc, m. */
  Lc: number;
  /** Tightest bend radius 1/(A (2π/Λ)²) at the crests, m (Infinity for A = 0). */
  minBendRadius: number;
  /** Mode-field diameter 2w (Marcuse fit), m. */
  mfd: number;
}

/** Fibre, wavelength λ (m), amplitude A (m), period Λ (m), affected length (m). NaN outside the domain. */
export function microbendSummary(f: StepIndexFiber, lambda: number, A: number, period: number, length: number): MicrobendSummary {
  const V = vNumber(f, lambda);
  const mode = lp01Mode(V);
  const alpha = sinusoidalMicrobendLoss(f, lambda, A, period, mode);
  const curvature = A * ((2 * Math.PI) / period) ** 2;
  return {
    V,
    gaussian: DB_PER_E_FOLD * gaussianMicrobendLoss(f, lambda, A, period, mode),
    firstOrder: Math.max(peakTiltLoss(f, lambda, A, period), alpha * period),
    dBPerMetre: DB_PER_E_FOLD * alpha,
    total: DB_PER_E_FOLD * alpha * length,
    Lc: criticalPeriod(f, lambda, mode),
    minBendRadius: curvature > 0 ? 1 / curvature : Infinity,
    mfd: 2 * modeFieldRadius(f, lambda),
  };
}
