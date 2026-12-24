/**
 * Degenerate four-wave mixing in a fibre (pump ω_p, signal ω_s, idler ω_i = 2ω_p − ω_s): the fibre optical parametric
 * amplifier with an undepleted CW pump. SI units: wavelengths in m, β₂ in s²/m, β₄ in s⁴/m, γ in 1/(W·m), powers in W.
 * Model tier: textbook approximation (undepleted, co-polarized CW waves; β expanded to fourth order about the pump; fibre
 * loss through fwmLossyEvolution).
 *
 * Sources:
 * - R. H. Stolen, J. E. Bjorkholm, IEEE J. Quantum Electron. 18, 1062 (1982), doi:10.1109/JQE.1982.1071660: parametric
 *   gain in fibres with the nonlinear phase-mismatch term.
 * - J. Hansryd, P. A. Andrekson, M. Westlund, J. Li, P.-O. Hedekvist, IEEE J. Sel. Top. Quantum Electron. 8, 506 (2002),
 *   doi:10.1109/JSTQE.2002.1016354: G_s = 1 + [(γP/g) sinh(gL)]², g² = (γP)² − (κ/2)², κ = Δβ + 2γP,
 *   Δβ = β₂Ω² + β₄Ω⁴/12 (odd orders cancel about the pump); peak gain cosh²(γPL) where κ = 0.
 * - G. P. Agrawal, Nonlinear Fiber Optics, 6th ed. (Academic Press, 2019), ch. 10: the same gain and the weak-pump limit
 *   (γPL)² sinc²(ΔβL/2).
 * The gain has the form of the χ⁽²⁾ OPA gain with Γ = γP and Δk = κ, so it reuses three-wave.ts.
 */
import { c } from "../constants";
import { nonlinearCoefficient } from "../fiber-optics/fiber-nonlinear";
import { parametricGain } from "./three-wave";

/** Idler wavelength from 2ω_p = ω_s + ω_i: 1/λ_i = 2/λ_p − 1/λ_s. NaN when the signal is above twice the pump frequency. */
export function fwmIdlerWavelength(lambdaPump: number, lambdaSignal: number): number {
  if (!(lambdaPump > 0 && lambdaSignal > 0)) return NaN;
  const inv = 2 / lambdaPump - 1 / lambdaSignal;
  return inv > 0 ? 1 / inv : NaN;
}

/** Angular detuning Ω = ω_s − ω_p (rad/s). */
export function fwmDetuning(lambdaPump: number, lambdaSignal: number): number {
  return 2 * Math.PI * c * (1 / lambdaSignal - 1 / lambdaPump);
}

/** Linear phase mismatch Δβ = β_s + β_i − 2β_p = β₂Ω² + β₄Ω⁴/12 (1/m). */
export function fwmLinearMismatch(beta2: number, omega: number, beta4 = 0): number {
  const o2 = omega * omega;
  return beta2 * o2 + (beta4 * o2 * o2) / 12;
}

/** Signal power gain G = 1 + [(γP/g) sinh(gL)]², κ = Δβ + 2γP (sin for g² < 0). */
export function fwmSignalGain(gammaP: number, deltaBeta: number, length: number): number {
  return parametricGain(gammaP, deltaBeta + 2 * gammaP, length);
}

/** Parametric gain coefficient g (1/m) = √((γP)² − (κ/2)²); NaN outside the gain band (g² < 0). */
export function fwmGainCoefficient(gammaP: number, deltaBeta: number): number {
  const kappa = deltaBeta + 2 * gammaP;
  const g2 = gammaP * gammaP - (kappa * kappa) / 4;
  return g2 >= 0 ? Math.sqrt(g2) : NaN;
}

/** Idler power (λ_s/λ_i)(G − 1)P_s: one idler photon per added signal photon. */
export function fwmIdlerPower(gain: number, signalPower: number, lambdaSignal: number, lambdaIdler: number): number {
  if (!(gain >= 1 && signalPower >= 0 && lambdaSignal > 0 && lambdaIdler > 0)) return NaN;
  return (lambdaSignal / lambdaIdler) * (gain - 1) * signalPower;
}

/**
 * Smallest detuning |Ω| (rad/s) at which κ = 0, i.e. β₂Ω² + β₄Ω⁴/12 = −2γP: the peak of the gain band. NaN if there is
 * none (e.g. β₂ ≥ 0 with β₄ ≥ 0).
 */
export function fwmPhaseMatchedDetuning(beta2: number, gammaP: number, beta4 = 0): number {
  const a = beta4 / 12;
  const b = beta2;
  const cc = 2 * gammaP;
  let roots: number[];
  if (a === 0) {
    roots = b !== 0 ? [-cc / b] : [];
  } else {
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return NaN;
    const qq = -(b + (b >= 0 ? 1 : -1) * Math.sqrt(disc)) / 2;
    roots = [qq / a, qq !== 0 ? cc / qq : NaN];
  }
  const positive = roots.filter((x) => x > 0 && Number.isFinite(x));
  return positive.length ? Math.sqrt(Math.min(...positive)) : NaN;
}

/** Most segments fwmLossyEvolution integrates over. */
const MAX_LOSSY_STEPS = 1e6;

/** Segments fwmLossyEvolution needs: αh ≤ 0.01 and γP₀L(αh)² ≤ 1e-5. */
export function fwmLossySteps(gamma: number, pumpPower: number, alpha: number, length: number): number {
  const aL = alpha * length;
  return Math.max(aL / 0.01, aL * Math.sqrt((gamma * pumpPower * length) / 1e-5), 1);
}

export interface FwmLossyPoint {
  /** Position z, m. */
  z: number;
  /** Net signal gain P_s(z)/P_s(0), loss included. */
  gain: number;
  /** Idler power over the seed power, |A_i(z)|²/P_s(0), loss included (multiply by λ_s/λ_i for photon conservation). */
  idler: number;
}

/**
 * Fibre OPA with loss α (power, 1/m) on all three waves and an undepleted pump P(z) = P₀e^(−αz). With A_j = B_j e^(−αz/2)
 * the linearized coupled equations (Agrawal, Nonlinear Fiber Optics, 6th ed., §10.2, loss added) are
 *   dB_s/dz = iγP(z)[2B_s + e^(iθ) B_i*],  dB_i/dz = iγP(z)[2B_i + e^(iθ) B_s*],  θ = 2γP₀L_eff(z) − Δβz,
 * L_eff(z) = (1 − e^(−αz))/α. In the frame b = B e^(−iθ/2) they read d(b_s, b_i*)/dz = M(b_s, b_i*) with
 * M = [[iκ/2, iγP], [−iγP, −iκ/2]], κ = Δβ + 2γP(z): constant coefficients once P is frozen. Each segment uses P at its
 * midpoint and the exact exponential e^(Mh) = cosh(gh)·1 + (sinh(gh)/g)·M, g² = (γP)² − (κ/2)² (cos/sin when g² < 0),
 * so the step count depends on αL and γP₀L, not on Δβ. Segments keep αh ≤ 0.01 and γP₀L(αh)² ≤ 1e-5 (relative error
 * ≲ 1e-6 against a converged run, tests). |b| = |B|, so the gains need no phase. `samples` points are returned, the last at z = L; empty for
 * invalid input or more than 10⁶ segments (αL in the thousands: the signal is gone). At α = 0 it is fwmSignalGain.
 * `maxSteps` caps the segments for a chart; the error grows with the square of the segment length.
 */
export function fwmLossyEvolution(
  gamma: number, pumpPower: number, deltaBeta: number, alpha: number, length: number, samples = 1, maxSteps = Infinity,
): FwmLossyPoint[] {
  if (!(gamma >= 0 && pumpPower >= 0 && Number.isFinite(deltaBeta) && alpha >= 0 && length > 0 && samples >= 1)) return [];
  const gP0 = gamma * pumpPower;
  const needed = fwmLossySteps(gamma, pumpPower, alpha, length);
  if (Math.max(1, Math.ceil(needed / samples)) * samples > MAX_LOSSY_STEPS) return [];
  const per = Math.max(1, Math.ceil(Math.min(needed, maxSteps) / samples));
  const steps = per * samples;
  const h = length / steps;
  // (b_s, conj b_i) as [Re b_s, Im b_s, Re b_i*, Im b_i*].
  let sr = 1, si = 0, ir = 0, ii = 0;
  const out: FwmLossyPoint[] = [];
  for (let s = 0; s < steps; s++) {
    const gP = gP0 * Math.exp(-alpha * (s + 0.5) * h);
    const k2 = (deltaBeta + 2 * gP) / 2;
    const g2 = gP * gP - k2 * k2;
    let C: number, S: number; // cosh(gh), sinh(gh)/g
    if (g2 > 0) { const g = Math.sqrt(g2); C = Math.cosh(g * h); S = Math.sinh(g * h) / g; }
    else if (g2 < 0) { const q = Math.sqrt(-g2); C = Math.cos(q * h); S = Math.sin(q * h) / q; }
    else { C = 1; S = h; }
    // b_s' = (C + iκ/2·S) b_s + iγP S b_i*;  b_i*' = −iγP S b_s + (C − iκ/2·S) b_i*.
    const a = k2 * S, c = gP * S;
    const nsr = C * sr - a * si - c * ii, nsi = C * si + a * sr + c * ir;
    const nir = c * si + C * ir + a * ii, nii = -c * sr + C * ii - a * ir;
    sr = nsr; si = nsi; ir = nir; ii = nii;
    if ((s + 1) % per === 0) {
      const z = (s + 1) * h, att = Math.exp(-alpha * z);
      out.push({ z, gain: (sr * sr + si * si) * att, idler: (ir * ir + ii * ii) * att });
    }
  }
  return out;
}

/** Net signal gain P_s(L)/P_s(0): Hansryd's closed form when lossless, else the segmented solution with the pump decaying as e^(−αz). */
export function fwmNetGain(gamma: number, pumpPower: number, deltaBeta: number, alpha: number, length: number): number {
  return alpha > 0
    ? fwmLossyEvolution(gamma, pumpPower, deltaBeta, alpha, length).at(-1)?.gain ?? NaN
    : fwmSignalGain(gamma * pumpPower, deltaBeta, length);
}

/** Segments of fwmLossyEvolution up to which a spectrum point uses it as it is. */
export const FWM_SPECTRUM_STEPS = 2000;

/**
 * Net signal gain of a lossy fibre for a chart, with segments that grow as the pump decays: h ∝ e^(αz/3) keeps the error
 * per segment, ∝ γP(z)h(αh)², the same along the fibre. fwmLossyEvolution's equal segments spend most of a long fibre
 * where no pump is left. P is its mean over the segment; γP₀L(αh)² ≤ 1e-3 at the input.
 */
function fwmChartGain(gamma: number, pumpPower: number, deltaBeta: number, alpha: number, length: number): number {
  const gP0 = gamma * pumpPower;
  const end = -Math.expm1((-alpha * length) / 3); // x = 1 − e^(−αz/3) at z = L, in equal steps
  const steps = Math.ceil(Math.min(5000, 300 + 3 * end * Math.sqrt((gP0 * length) / 1e-3)));
  let sr = 1, si = 0, ir = 0, ii = 0; // as in fwmLossyEvolution
  let z = 0, left = 1; // P/P₀ = (1 − x)³
  for (let s = 1; s <= steps; s++) {
    const rest = 1 - (end * s) / steps;
    const zNext = s === steps ? length : (-3 / alpha) * Math.log(rest);
    const h = zNext - z, leftNext = rest ** 3;
    const gP = (gP0 * (left - leftNext)) / (alpha * h);
    const k2 = (deltaBeta + 2 * gP) / 2, g2 = gP * gP - k2 * k2, g = Math.sqrt(Math.abs(g2));
    const C = g2 > 0 ? Math.cosh(g * h) : Math.cos(g * h);
    const S = g === 0 ? h : (g2 > 0 ? Math.sinh(g * h) : Math.sin(g * h)) / g;
    const a = k2 * S, c = gP * S;
    [sr, si, ir, ii] = [C * sr - a * si - c * ii, C * si + a * sr + c * ir, c * si + C * ir + a * ii, -c * sr + C * ii - a * ir];
    if (!Number.isFinite(sr)) return NaN; // the gain overflows
    z = zNext;
    left = leftNext;
  }
  return (sr * sr + si * si) * Math.exp(-alpha * length);
}

/**
 * Net signal gain at 401 detunings from −span to +span (rad/s) for the page's chart. The gain is even in Ω, so half is
 * computed. A lossy fibre that needs more than FWM_SPECTRUM_STEPS segments goes through fwmChartGain, within 0.05 dB of
 * the full result (tests); below that the values are fwmNetGain's.
 */
export function fwmGainSpectrum(
  gamma: number, pumpPower: number, beta2: number, beta4: number, alpha: number, length: number, span: number,
): { omega: number; gain: number }[] {
  const needed = alpha > 0 ? fwmLossySteps(gamma, pumpPower, alpha, length) : 0;
  const pointGain = needed > FWM_SPECTRUM_STEPS && needed <= MAX_LOSSY_STEPS ? fwmChartGain : fwmNetGain;
  const half = Array.from({ length: 201 }, (_, i) =>
    pointGain(gamma, pumpPower, fwmLinearMismatch(beta2, (i / 200) * span, beta4), alpha, length));
  return Array.from({ length: 401 }, (_, i) => ({ omega: ((i - 200) / 200) * span, gain: half[Math.abs(i - 200)] }));
}

/** Why the lossy or lossless gain has no value: loss, step limit or overflow. */
export function fwmNoGainReason(gamma: number, pumpPower: number, alpha: number, length: number): string {
  const aL = alpha * length;
  if (aL > 700) return `The fiber loss αL = ${aL.toPrecision(3)} nepers is beyond floating point: nothing measurable reaches the output.`;
  if (alpha > 0 && fwmLossySteps(gamma, pumpPower, alpha, length) > MAX_LOSSY_STEPS) {
    return `The fiber loss αL = ${aL.toPrecision(3)} nepers together with γP_pL = ${(gamma * pumpPower * length).toPrecision(3)} rad needs more than 10⁶ integration steps: no gain is computed.`;
  }
  return "The gain overflows: the pump would be depleted long before this.";
}

export interface FwmInput {
  lambdaPump: number;
  lambdaSignal: number;
  /** Pump and seed powers, W. */
  pumpPower: number;
  seedPower: number;
  /** Nonlinear index n₂, m²/W. */
  n2: number;
  /** Effective area, m². */
  area: number;
  /** Fibre length, m. */
  length: number;
  /** β₂ in s²/m, β₄ in s⁴/m at the pump. */
  beta2: number;
  beta4: number;
  /** Power loss α, 1/m. */
  alpha: number;
}

export interface FwmSummary {
  /** γ = 2πn₂/(λA_eff), 1/(W·m). */
  gamma: number;
  gammaP: number;
  lambdaIdler: number;
  /** Signal gain G_s (net of loss), linear. NaN without an idler. */
  gain: number;
  idlerPower: number;
  /** Linear mismatch Δβ and κ = Δβ + 2γP, 1/m. */
  deltaBeta: number;
  kappa: number;
  /** Gain coefficient g, 1/m; NaN outside the gain band. */
  gainCoefficient: number;
  /** Detuning of the κ = 0 gain peak, rad/s (NaN if none). */
  peakDetuning: number;
  /** Gain at that peak, linear (net, with loss, when α > 0); NaN without a peak. */
  peakGain: number;
  /** Wavelength shift of the peak on the long side, m. */
  peakShift: number;
  /** Pump power taken by signal and idler before the fibre loss, W. */
  converted: number;
}

/**
 * The four-wave-mixing page's results (Hansryd et al. 2002; Agrawal, Nonlinear Fiber Optics, ch. 10): gains, idler power,
 * mismatch and the κ = 0 peak, with the lossy evolution when α > 0.
 */
export function fwmSummary(p: FwmInput): FwmSummary {
  const { lambdaPump, lambdaSignal, pumpPower: Pp, seedPower: Ps, length: L, alpha, beta2, beta4 } = p;
  const lossy = alpha > 0;
  const gamma = nonlinearCoefficient(p.n2, lambdaPump, p.area);
  const gammaP = gamma * Pp;
  const lambdaI = fwmIdlerWavelength(lambdaPump, lambdaSignal);
  const valid = Number.isFinite(lambdaI);
  const omega = fwmDetuning(lambdaPump, lambdaSignal);
  const deltaBeta = fwmLinearMismatch(beta2, omega, beta4);
  const lossyEnd = valid && lossy ? fwmLossyEvolution(gamma, Pp, deltaBeta, alpha, L).at(-1) : undefined;
  const gain = !valid ? NaN : lossy ? lossyEnd?.gain ?? NaN : fwmSignalGain(gammaP, deltaBeta, L);
  const idlerPower = !valid
    ? NaN
    : lossy ? (lossyEnd ? (lambdaSignal / lambdaI) * lossyEnd.idler * Ps : NaN) : fwmIdlerPower(gain, Ps, lambdaSignal, lambdaI);
  const peakDetuning = fwmPhaseMatchedDetuning(beta2, gammaP, beta4);
  const peakGain = !Number.isFinite(peakDetuning) ? NaN : lossy ? fwmNetGain(gamma, Pp, fwmLinearMismatch(beta2, peakDetuning, beta4), alpha, L) : Math.cosh(gammaP * L) ** 2;
  // 1/λ = 1/λ_p − Ω/(2πc) on the long-wavelength side.
  const peakShift = 1 / (1 / lambdaPump - peakDetuning / (2 * Math.PI * c)) - lambdaPump;
  const unattenuated = lossy ? Math.exp(alpha * L) : 1;
  return {
    gamma,
    gammaP,
    lambdaIdler: lambdaI,
    gain,
    idlerPower,
    deltaBeta,
    kappa: deltaBeta + 2 * gammaP,
    gainCoefficient: fwmGainCoefficient(gammaP, deltaBeta),
    peakDetuning,
    peakGain,
    peakShift,
    converted: Ps * (gain * unattenuated - 1) + idlerPower * unattenuated,
  };
}
