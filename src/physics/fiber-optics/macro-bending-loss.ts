/**
 * LP01 mode of a step-index, weakly guiding fibre, and the radius at which a bent silica fibre behaves like an unstrained
 * one. The bend loss itself is in bent-fiber-mode.ts. SI units in and out. Model tier: textbook.
 *
 * Fibre: core radius a, core index n₁, NA = √(n₁² − n₂²) ≪ n₁. At vacuum wavelength λ, k = 2π/λ,
 * V = k·a·NA, and the LP01 eigenvalues U, W (U² + W² = V²) solve U J₁(U)/J₀(U) = W K₁(W)/K₀(W)
 * (Gloge, Appl. Opt. 10, 2252 (1971)).
 *
 * Elasto-optic correction: bending strains the glass, which tilts the index profile the other way and makes silica
 * behave as if R were larger, R_eff = R/(1 − p_e), p_e = (n₁²/2)[p₁₂ − ν(p₁₁ + p₁₂)] (Nagano, Kawakami & Nishida,
 * Appl. Opt. 17, 2080 (1978), doi:10.1364/AO.17.002080; Schermer & Cole, IEEE J. Quantum Electron. 43, 899 (2007),
 * doi:10.1109/JQE.2007.903364, eq. 3: R_eff ≈ 1.25 R). With the Bertholds–Dändliker coefficients used for the FBG
 * gauge factor, R_eff = 1.253 R at n₁ = 1.444.
 *
 * Mode-field radius: Marcuse's Gaussian fit w/a = 0.65 + 1.619 V^(−3/2) + 2.879 V^(−6)
 * (D. Marcuse, Bell Syst. Tech. J. 56, 703 (1977); within ~1 % for 1.2 < V < 2.4).
 */
import { DB_PER_E_FOLD, besselJ, besselKScaled } from "../math";
import { effectivePhotoelastic } from "./fiber-bragg-grating";

export interface StepIndexFiber {
  /** Core radius a, m, > 0. */
  a: number;
  /** Core refractive index n₁, ≥ 1. */
  n1: number;
  /** Numerical aperture √(n₁² − n₂²), 0 < NA < n₁. */
  NA: number;
}

export interface Lp01Mode {
  V: number;
  /** Core eigenvalue U = a√((n₁k)² − β²). */
  U: number;
  /** Cladding eigenvalue W = a√(β² − (n₂k)²). */
  W: number;
}

/** First zero of J₀: the LP11 cutoff V (single-mode below it). */
export const LP11_CUTOFF_V = 2.404825557695773;

/**
 * Below this V (W < 5e-4 there) the LP01 field spreads far into the cladding, any bend strips it off,
 * and W = √(V² − U²) loses precision, so the model returns NaN.
 */
export const MIN_V = 0.5;

const validFiber = ({ a, n1, NA }: StepIndexFiber) =>
  a > 0 && n1 >= 1 && NA > 0 && NA < n1 && Number.isFinite(a * n1 * NA);

/** Normalized frequency V = 2π a NA / λ. NaN outside the domain. */
export function vNumber(f: StepIndexFiber, lambda: number): number {
  return validFiber(f) && lambda > 0 && Number.isFinite(lambda) ? (2 * Math.PI * f.a * f.NA) / lambda : NaN;
}

/** LP11 cutoff wavelength λc = 2π a NA / 2.4048, m. */
export function lp11CutoffWavelength(f: StepIndexFiber): number {
  return validFiber(f) ? (2 * Math.PI * f.a * f.NA) / LP11_CUTOFF_V : NaN;
}

/**
 * LP01 eigenvalues for a given V (MIN_V ≤ V < ∞): the root of
 *   r(U) = U J₁(U) − J₀(U) · W K₁(W)/K₀(W)   (W K₁/K₀ → 0 as W → 0)
 * on [0, min(V, 2.4048)], where r(0) = −V K₁(V)/K₀(V) < 0 and r > 0 at the upper end, with one root.
 * Illinois (modified regula falsi) keeps the bracket; it stops when a step moves U by < 1e-14·U
 * (typically 8–12 evaluations, capped at 100).
 */
export function lp01Mode(V: number): Lp01Mode {
  if (!(V >= MIN_V) || !Number.isFinite(V)) return { V, U: NaN, W: NaN };
  const residual = (u: number) => {
    const w = Math.sqrt(Math.max(V * V - u * u, 0));
    const ratio = w === 0 ? 0 : (w * besselKScaled(1, w)) / besselKScaled(0, w);
    return u * besselJ(1, u) - besselJ(0, u) * ratio;
  };
  let a = 0;
  let fa = residual(a);
  let b = Math.min(V, LP11_CUTOFF_V);
  let fb = residual(b);
  let U = b;
  let side = 0;
  for (let i = 0; i < 100; i++) {
    const next = (a * fb - b * fa) / (fb - fa);
    const done = Math.abs(next - U) <= 1e-14 * next;
    U = next;
    if (done) break;
    const fU = residual(U);
    if (fU === 0) break;
    if (fU * fb > 0) {
      b = U;
      fb = fU;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = U;
      fa = fU;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return { V, U, W: Math.sqrt(V * V - U * U) };
}

/** V range of Marcuse's Gaussian fit (Bell Syst. Tech. J. 56, 703, 1977): within ~1 % for 1.2 < V < 2.4. */
export const MFD_FIT_V_RANGE = [1.2, 2.4] as const;

/**
 * Mode-field radius (1/e² intensity), m, from Marcuse's 1977 fit. NaN below MIN_V; callers flag V outside
 * MFD_FIT_V_RANGE, where the fit is an extrapolation.
 */
export function modeFieldRadius(f: StepIndexFiber, lambda: number): number {
  const V = vNumber(f, lambda);
  if (!(V >= MIN_V)) return NaN;
  return f.a * (0.65 + 1.619 / V ** 1.5 + 2.879 / V ** 6);
}

export { DB_PER_E_FOLD }; // defined once in math.ts; re-exported for the fibre pages that import it from here

/** Equivalent bend radius R/(1 − p_e) with the elasto-optic correction (see the header), m. */
export function elastoOpticBendRadius(R: number, n1: number): number {
  return R / (1 - effectivePhotoelastic(n1));
}

/**
 * Step-index equivalent of a standard G.652 fibre (SMF-28-like): a = 4.1 µm, NA 0.1246 (LP11 cutoff ≈ 1335 nm,
 * MFD ≈ 10.1 µm at 1550 nm by Marcuse's fit). Used by the bend-insensitive-fibre page and its API schema.
 */
export const SMF28_EQUIVALENT = { a: 4.1e-6, NA: 0.1246 } as const;
