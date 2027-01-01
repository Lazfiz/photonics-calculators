/**
 * Photodiode capacitance and speed. SI units: F, V, Ω, m, m/s, Hz. Invalid inputs give NaN.
 *
 * - Junction capacitance C_j = C_j0/(1 + V_R/V_bi)^m with m = 1/2 (abrupt) or 1/3 (linearly graded); depletion width
 *   W = ε₀·ε_r·A/C. S. M. Sze, K. K. Ng, Physics of Semiconductor Devices, 3rd ed. (Wiley 2007), ch. 2.
 * - RC limit f_RC = 1/(2π·R·C) of a first-order low-pass; white noise of density S₀ through it integrates to
 *   S₀·f_RC·atan(B/f_RC), which tends to S₀·f_RC·π/2 (k_B·T/C for Johnson noise of R).
 * - Transit-time limit: a charge sheet crossing W at speed v gives a rectangular current pulse of length τ = W/v,
 *   |H(f)| = |sin(πfτ)/(πfτ)|, so f_tr = 0.443·v/W (root of sin x/x = 1/√2, x = 1.3916). Uniform generation with equal
 *   electron and hole speeds gives a triangular pulse and 0.553·v/W. Combined bandwidth 1/f² = 1/f_RC² + 1/f_tr².
 * - Both carriers: a pair generated at depth x below the illuminated edge sends one carrier back over x at v₁ and the
 *   other over W − x at v₂, each inducing the current q·v/W while it moves. Weighted with e^(−αx) this is the two-carrier
 *   response of eq. (1) in J. E. Bowers, C. A. Burrus, J. Lightwave Technol. 5, 1339 (1987), doi:10.1109/JLT.1987.1075419.
 * - Diffusion tail: light absorbed below the depletion width W in a field-free substrate gives minority carriers that
 *   diffuse to the junction. Gärtner's DC split (W. W. Gärtner, Phys. Rev. 116, 84 (1959), doi:10.1103/PhysRev.116.84):
 *   drift 1 − e^(−αW), diffusion e^(−αW)·αL/(1 + αL). Under modulation e^(iωt) the continuity equation
 *   D·p'' − p/τ − iω·p + g = 0 keeps the steady-state form with L replaced by L_ω = L/√(1 + iωτ), τ = L²/D
 *   (L. M. Peter, Chem. Rev. 90, 753 (1990), doi:10.1021/cr00103a005; J. Bisquert, J. Phys. Chem. B 106, 325 (2002),
 *   doi:10.1021/jp011941g). With p(W) = 0 and a semi-infinite substrate, the diffusion current is
 *   qΦ·e^(−αW)·αL_ω/(1 + αL_ω). Transit and RC limits act on top of this intrinsic response.
 */

import { epsilon_0 } from "../constants";
import { abs as cabs, add, complex, div, mul, sqrt as csqrt, type Complex } from "../complex";

/** Grading exponent m of C ∝ (V_bi + V_R)^−m: abrupt 1/2, linearly graded 1/3 (Sze & Ng ch. 2). */
export const GRADING_EXPONENT = { abrupt: 1 / 2, graded: 1 / 3 } as const;

/** f_tr·τ for a rectangular transit pulse: x/π where sin x/x = 1/√2. */
export const TRANSIT_FACTOR = 0.44294647;

/** Junction capacitance C_j0/(1 + V_R/V_bi)^m at reverse bias V_R ≥ 0 (same unit as C_j0). */
export function junctionCapacitance(c0: number, reverseBias: number, builtIn: number, m: number): number {
  if (!(c0 > 0) || !(reverseBias >= 0) || !(builtIn > 0) || !(m > 0)) return NaN;
  return c0 / Math.pow(1 + reverseBias / builtIn, m);
}

/** Depletion width ε₀·ε_r/C'' of a parallel-plate junction with capacitance per area C'' (F/m²), m. */
export function depletionWidth(capacitancePerArea: number, epsR: number): number {
  if (!(capacitancePerArea > 0) || !(epsR > 0)) return NaN;
  return (epsilon_0 * epsR) / capacitancePerArea;
}

/** Relative permittivity of silicon, 11.9 (Sze & Ng 2007, appendix G). */
export const EPS_R_SILICON = 11.9;

/** Depletion capacitance ε₀·ε_r·A/W of a parallel-plate junction of area A (m²) and width W (m), F. */
export function depletionCapacitance(area: number, width: number, epsR: number): number {
  if (!(area >= 0) || !(width > 0) || !(epsR > 0)) return NaN;
  return (epsilon_0 * epsR * area) / width;
}

/** −3 dB frequency 1/(2π·R·C) of a first-order RC low-pass, Hz. */
export function rcBandwidth(resistance: number, capacitance: number): number {
  if (!(resistance > 0) || !(capacitance > 0)) return NaN;
  return 1 / (2 * Math.PI * resistance * capacitance);
}

/** Transit-time −3 dB frequency 0.443·v/W of a carrier sheet crossing the depletion width W at speed v, Hz. */
export function transitBandwidth(velocity: number, width: number): number {
  if (!(velocity > 0) || !(width > 0)) return NaN;
  return (TRANSIT_FACTOR * velocity) / width;
}

/** Combined −3 dB frequency 1/√(1/f_RC² + 1/f_tr²), Hz. */
export function combinedBandwidth(fRC: number, fTransit: number): number {
  if (!(fRC > 0) || !(fTransit > 0)) return NaN;
  return 1 / Math.sqrt(1 / fRC ** 2 + 1 / fTransit ** 2);
}

/** White noise of density S₀ (per Hz) through a first-order low-pass f_c, integrated from 0 to B: S₀·f_c·atan(B/f_c). */
export function rcFilteredNoise(density: number, fCorner: number, bandwidth: number): number {
  if (!(density >= 0) || !(fCorner > 0) || !(bandwidth >= 0)) return NaN;
  return density * fCorner * Math.atan(bandwidth / fCorner);
}

/** Share of the DC photocurrent generated inside W: (1 − e^(−αW))/(1 − e^(−αW)/(1 + αL)) (Gärtner 1959). α in 1/m, W and L in m. */
export function driftFraction(alpha: number, width: number, diffusionLength: number): number {
  if (!(alpha > 0) || !(width >= 0) || !(diffusionLength >= 0) || alpha === Infinity) return NaN;
  const aL = alpha * diffusionLength;
  const drift = -Math.expm1(-alpha * width);
  const total = (aL - Math.expm1(-alpha * width)) / (1 + aL);
  return total > 0 ? drift / total : NaN;
}

/**
 * Intrinsic photocurrent response at frequency f normalised to DC (complex):
 * [1 − e^(−αW) + e^(−αW)·αL/(αL + √(1 + iωτ))]/[1 − e^(−αW)/(1 + αL)], τ = L²/D. D in m²/s.
 */
export function diffusionResponse(f: number, alpha: number, width: number, diffusionLength: number, diffusivity: number): Complex {
  const share = driftFraction(alpha, width, diffusionLength);
  if (!(f >= 0) || !(diffusivity > 0) || !Number.isFinite(share)) return complex(NaN, NaN);
  const aL = alpha * diffusionLength;
  const tau = diffusionLength ** 2 / diffusivity;
  const decay = Math.exp(-alpha * width);
  const total = (aL - Math.expm1(-alpha * width)) / (1 + aL);
  const s = csqrt(complex(1, 2 * Math.PI * f * tau));
  const diffusion = div(complex(decay * aL), add(complex(aL), s));
  return div(add(complex(-Math.expm1(-alpha * width)), diffusion), complex(total));
}

/**
 * First frequency where g(f) = |H(f)| − 1/√2 turns ≤ 0: scan in 0.01-decade steps from 10^(log0) over `decades`
 * decades, then 100 bisections in log f (relative tolerance < 1e-12). Infinity when no crossing lies in the range.
 */
function firstCrossing(g: (f: number) => number, log0: number, decades: number): number {
  let lo = log0;
  if (!(g(10 ** lo) > 0)) return NaN;
  for (let i = 1; i <= decades * 100; i++) {
    let hi = log0 + i * 0.01;
    if (g(10 ** hi) <= 0) {
      for (let k = 0; k < 100; k++) {
        const mid = (lo + hi) / 2;
        if (g(10 ** mid) > 0) lo = mid;
        else hi = mid;
      }
      return 10 ** ((lo + hi) / 2);
    }
    lo = hi;
  }
  return Infinity;
}

/**
 * Frequency where |diffusionResponse| falls to 1/√2, Hz. Infinity when the drift share is ≥ 1/√2: the diffusion term
 * keeps a phase between 0 and −45°, so |H| stays above the drift share (and |H| falls monotonically, one crossing).
 * Scan over ±8 decades around D·(α² + 1/L²)/2π; a share within ≈ 1e-6 of 1/√2 puts the crossing beyond it: Infinity.
 */
export function diffusionBandwidth(alpha: number, width: number, diffusionLength: number, diffusivity: number): number {
  const share = driftFraction(alpha, width, diffusionLength);
  if (!Number.isFinite(share) || !(diffusivity > 0)) return NaN;
  if (share >= Math.SQRT1_2 || diffusionLength === 0) return Infinity;
  const g = (f: number) => cabs(diffusionResponse(f, alpha, width, diffusionLength, diffusivity)) - Math.SQRT1_2;
  const center = Math.log10((diffusivity * (alpha ** 2 + diffusionLength ** -2)) / (2 * Math.PI));
  return firstCrossing(g, center - 8, 16);
}

/** (1 − e^(−iθ))/(iθ): normalised response of a charge sheet whose crossing takes the phase θ = ωt. */
function sheetResponse(theta: number): Complex {
  if (theta === 0) return complex(1);
  const s = Math.sin(theta / 2);
  return complex(Math.sin(theta) / theta, (-2 * s * s) / theta);
}

/**
 * ∫₀^a e^(−u)·(1 − e^(−iθ·u/a))/(iθ) du with a = αW: the carriers that run back over the depth x = uW/a. At θ → 0 it
 * tends to the mean travelled share, ∫ e^(−u)·u/a du. Below θ = 1e-4 the first two terms of the series are exact to 1e-9.
 */
function returningCarriers(a: number, theta: number): Complex {
  const e = Math.exp(-a);
  const m0 = -Math.expm1(-a);
  // ∫ uⁿ·e^(−u) du from 0 to a for n = 1, 2; for small a by the leading terms, where the closed form cancels.
  const m1 = a < 1e-3 ? a ** 2 / 2 - a ** 3 / 3 + a ** 4 / 8 : m0 - a * e;
  const m2 = a < 1e-2 ? a ** 3 / 3 - a ** 4 / 4 + a ** 5 / 10 - a ** 6 / 36 : 2 * m1 - a * a * e;
  if (theta < 1e-4) return complex(m1 / a, (-theta * m2) / (2 * a * a));
  // ∫ e^(−u(1 + iθ/a)) du = a·(1 − e^(−a − iθ))/(a + iθ)
  const moved = div(complex(a * (1 - e * Math.cos(theta)), a * e * Math.sin(theta)), complex(a, theta));
  return div(complex(m0 - moved.re, -moved.im), complex(0, theta));
}

/** The same integral for the carriers that cross the rest, W − x. */
function crossingCarriers(a: number, theta: number): Complex {
  const e = Math.exp(-a);
  const m0 = -Math.expm1(-a);
  const m1 = a < 1e-3 ? a ** 2 / 2 - a ** 3 / 3 + a ** 4 / 8 : m0 - a * e;
  const m2 = a < 1e-2 ? a ** 3 / 3 - a ** 4 / 4 + a ** 5 / 10 - a ** 6 / 36 : 2 * m1 - a * a * e;
  if (theta < 1e-4) return complex(m0 - m1 / a, (-theta * (m0 - (2 * m1) / a + m2 / (a * a))) / 2);
  // ∫ e^(−u)·e^(−iθ(1 − u/a)) du = a·(e^(−iθ) − e^(−a))/(a − iθ)
  const moved = div(complex(a * (Math.cos(theta) - e), -a * Math.sin(theta)), complex(a, -theta));
  return div(complex(m0 - moved.re, -moved.im), complex(0, theta));
}

/**
 * Photocurrent of the light absorbed inside W at frequency f, per absorbed-in-W-or-deeper photon (complex): 1 − e^(−αW) at
 * f = 0. `returnVelocity` belongs to the carrier that leaves at the illuminated edge, `crossingVelocity` to the other.
 */
function driftResponse(f: number, alpha: number, width: number, returnVelocity: number, crossingVelocity: number): Complex {
  const omega = 2 * Math.PI * f;
  const a = alpha * width;
  return add(returningCarriers(a, (omega * width) / returnVelocity), crossingCarriers(a, (omega * width) / crossingVelocity));
}

/** −3 dB frequency of the carriers generated inside W, both carriers moving (Bowers & Burrus 1987, eq. (1)), Hz. */
export function twoCarrierBandwidth(alpha: number, width: number, returnVelocity: number, crossingVelocity: number): number {
  if (!(alpha > 0) || alpha === Infinity || !(width > 0) || !(returnVelocity > 0) || !(crossingVelocity > 0)) return NaN;
  const dc = -Math.expm1(-alpha * width);
  const g = (f: number) => cabs(driftResponse(f, alpha, width, returnVelocity, crossingVelocity)) / dc - Math.SQRT1_2;
  // The mean travel time is at most W/v of the slower carrier, and never below a fraction of W/v of the faster one.
  return firstCrossing(g, Math.log10(Math.min(returnVelocity, crossingVelocity) / width) - 2, 6);
}

export interface PhotodiodeResponseInputs {
  /** Absorption coefficient α, 1/m. */
  alpha: number;
  /** Depletion width W, m. */
  width: number;
  /** Substrate minority-carrier diffusion length L, m. */
  diffusionLength: number;
  /** Minority-carrier diffusivity D, m²/s. */
  diffusivity: number;
  /** Velocity of the carrier that leaves at the illuminated edge, m/s. The carriers that diffuse in from the substrate are of this kind. */
  returnVelocity: number;
  /** Velocity of the carrier that crosses towards the substrate, m/s. */
  crossingVelocity: number;
  /** RC-limited −3 dB frequency, Hz. */
  fRC: number;
}

/**
 * |H(f)| of the whole photodiode, 1 at DC: carriers generated inside W (both moving) + carriers that diffuse in from the
 * substrate and then cross all of W as a sheet, × RC pole 1/√(1 + (f/f_RC)²).
 */
export function photodiodeResponse(f: number, p: PhotodiodeResponseInputs): number {
  const share = driftFraction(p.alpha, p.width, p.diffusionLength);
  if (!(f >= 0) || !(p.returnVelocity > 0) || !(p.crossingVelocity > 0) || !(p.fRC > 0) || !(p.diffusivity > 0) || !Number.isFinite(share)) return NaN;
  const aL = p.alpha * p.diffusionLength;
  const inside = -Math.expm1(-p.alpha * p.width);
  const total = (aL + inside) / (1 + aL);
  const s = csqrt(complex(1, (2 * Math.PI * f * p.diffusionLength ** 2) / p.diffusivity));
  const arriving = div(complex(Math.exp(-p.alpha * p.width) * aL), add(complex(aL), s));
  const late = mul(arriving, sheetResponse((2 * Math.PI * f * p.width) / p.returnVelocity));
  const current = add(driftResponse(f, p.alpha, p.width, p.returnVelocity, p.crossingVelocity), late);
  return cabs(current) / total / Math.hypot(1, f / p.fRC);
}

/** First −3 dB frequency of photodiodeResponse, Hz: scan from 1e-8 of the lowest corner up to 4× the highest. */
export function photodiodeBandwidth(p: PhotodiodeResponseInputs): number {
  if (!Number.isFinite(photodiodeResponse(0, p))) return NaN;
  const transit = TRANSIT_FACTOR / p.width;
  const corners = [transit * p.returnVelocity, transit * p.crossingVelocity, p.fRC, (p.diffusivity * (p.alpha ** 2 + p.diffusionLength ** -2)) / (2 * Math.PI)]
    .filter(f => f > 0 && Number.isFinite(f));
  const log0 = Math.log10(Math.min(...corners)) - 8;
  const decades = Math.ceil(Math.log10(4 * Math.max(...corners)) - log0);
  return firstCrossing(f => photodiodeResponse(f, p) - Math.SQRT1_2, log0, decades);
}
