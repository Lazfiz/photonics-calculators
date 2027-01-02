/**
 * Quasi-three-level laser (Yb:YAG thin disk) with a top-hat pump and mode of equal area: threshold inversion with
 * reabsorption at the laser wavelength, pump bleaching, multipass pump absorption, threshold pump power, slope efficiency
 * and the axial temperature rise of a disk cooled through its back face. SI units; cross-sections in m², N in 1/m³.
 * Model tier: textbook. Inversion uniform through the disk and clamped above threshold, cross-sections independent of
 * temperature, mean-field gain (small round-trip loss), amplified spontaneous emission as one effective path. T. Y. Fan, R. L. Byer, IEEE
 * J. Quantum Electron. 23, 605 (1987), doi 10.1109/JQE.1987.1073371; T. Taira, W. M. Tulloch, R. L. Byer, Appl. Opt.
 * 36, 1867 (1997), doi 10.1364/AO.36.001867; A. Giesen et al., Appl. Phys. B 58, 365 (1994), doi 10.1007/BF01081875.
 * Share η_o of the pump light: B. Deppe et al., arXiv:1508.03489 (2015), Eq. 2. Spontaneous emission and pump mirrors: H. Jo et al., arXiv:2606.21798 (2026), Eqs. 4, 6 and 9.
 *
 *   β = N₂/N                         excited fraction
 *   m d N(β σ_e − (1 − β) σ_a) = δ   threshold, m laser passes through the disk of thickness d per round trip
 *   α_p = N(σ_ap − β(σ_ap + σ_ep))   pump absorption, t = e^{−α_p d} per pass
 *   η_abs = (1 − t)(1 − (tR)^M)/(1 − tR)   after M pump passes with pump mirrors of reflectivity R; (tR)^M is left over
 *   F = 1 + gL e^x (I₀(x) − I₁(x))   amplified spontaneous emission, x = gL/2, L = pump radius, g = N(β σ_e − (1 − β) σ_a)
 *   P_th = F h c N d β_th A/(λ_p τ η_abs)
 *   dP_out/dP_p = η_o η_abs (λ_p/λ) T_ln/δ,   T_ln = −ln R_oc, η_o = share of the pump light the laser beam collects
 *   ΔT = η_h η_abs P_p d/(2κA)       front-to-back rise, uniform heating, back face cooled
 */
import { c, h } from "../constants";
import { besselIScaled01 } from "../math";
import { logarithmicLoss, roundTripLoss } from "./laser-resonator";

/** Excited fraction at which the round-trip gain m d N(βσ_e − (1 − β)σ_a) equals the loss δ. */
export function thresholdInversion(delta: number, passes: number, thickness: number, N: number, sigmaE: number, sigmaA: number): number {
  if (!(delta >= 0 && passes > 0 && thickness > 0 && N > 0 && sigmaE > 0 && sigmaA >= 0)) return NaN;
  return (delta / (passes * thickness * N) + sigmaA) / (sigmaE + sigmaA);
}

/** Pump absorption coefficient N(σ_ap − β(σ_ap + σ_ep)), 1/m; ≤ 0 means the pump is bleached. */
export function pumpAbsorption(N: number, sigmaAP: number, sigmaEP: number, beta: number): number {
  if (!(N > 0 && sigmaAP > 0 && sigmaEP >= 0 && beta >= 0 && beta <= 1)) return NaN;
  return N * (sigmaAP - beta * (sigmaAP + sigmaEP));
}

/**
 * Pump fraction absorbed in the disk after M passes, (1 − t)(1 − (tR)^M)/(1 − tR) with t = e^{−α d}; 0 for a bleached medium.
 * R is the reflectivity of the pump optics per pass (Jo et al. 2026, Eq. 6); R = 1 gives 1 − e^{−M α d}.
 */
export function multipassAbsorption(alpha: number, thickness: number, pumpPasses: number, reflectivity = 1): number {
  if (!(Number.isFinite(alpha) && thickness > 0 && pumpPasses > 0 && reflectivity > 0 && reflectivity <= 1)) return NaN;
  if (alpha <= 0) return 0;
  const perPass = -alpha * thickness + Math.log(reflectivity); // ln(tR)
  return (Math.expm1(-alpha * thickness) * Math.expm1(pumpPasses * perPass)) / -Math.expm1(perPass);
}

/** Pump fraction left over after M passes, (tR)^M, 1 or less. */
export function leftoverPump(alpha: number, thickness: number, pumpPasses: number, reflectivity = 1): number {
  if (!(Number.isFinite(alpha) && thickness > 0 && pumpPasses > 0 && reflectivity > 0 && reflectivity <= 1)) return NaN;
  return Math.exp(-pumpPasses * Math.max(0, alpha) * thickness) * reflectivity ** pumpPasses;
}

/** Pump absorption coefficient that leaves the fraction `leftover` of the pump after M passes, −ln(leftover^{1/M}/R)/d, 1/m. */
export function absorptionFromLeftover(leftover: number, thickness: number, pumpPasses: number, reflectivity = 1): number {
  if (!(leftover > 0 && leftover < 1 && thickness > 0 && pumpPasses > 0 && reflectivity > 0 && reflectivity <= 1)) return NaN;
  return (Math.log(reflectivity) - Math.log(leftover) / pumpPasses) / thickness;
}

/** Small-signal gain coefficient N(β σ_e − (1 − β) σ_a) at the laser wavelength, 1/m. */
export function gainCoefficient(N: number, beta: number, sigmaE: number, sigmaA: number): number {
  return N * (beta * sigmaE - (1 - beta) * sigmaA);
}

/**
 * Factor by which amplified spontaneous emission raises the loss of excited ions: 1 + gL e^x (I₀(x) − I₁(x)), x = gL/2.
 * The photon flux of Jo et al. 2026, Eq. 9, for a disk without an undoped cap, (N₂/τ) L e^x (I₀ − I₁), removes ions at the
 * rate g times the flux, next to the N₂/τ of plain spontaneous emission. L is the pump radius. Infinity above gL = 700.
 */
export function aseFactor(gain: number, length: number): number {
  if (!(Number.isFinite(gain) && length > 0)) return NaN;
  const gL = gain * length;
  if (gL <= 0) return 1;
  if (gL > 700) return Infinity;
  const [i0, i1] = besselIScaled01(gL / 2);
  return 1 + gL * Math.exp(gL) * (i0 - i1);
}

/** Incident pump power that holds the inversion β over a pumped area A, h c N d β A/(λ_p τ η_abs), W. */
export function quasiThreeLevelThreshold(
  N: number, thickness: number, beta: number, area: number, lambdaPump: number, tau: number, etaAbs: number,
): number {
  if (!(N > 0 && thickness > 0 && beta >= 0 && area > 0 && lambdaPump > 0 && tau > 0)) return NaN;
  return etaAbs > 0 ? (h * c * N * thickness * beta * area) / (lambdaPump * tau * etaAbs) : NaN;
}

/** Slope efficiency η_abs (λ_p/λ) T_ln/δ with T_ln = −ln R_oc and δ the round-trip loss. */
export function quasiThreeLevelSlope(etaAbs: number, lambdaPump: number, lambda: number, Roc: number, delta: number): number {
  if (!(etaAbs >= 0 && lambdaPump > 0 && lambda > 0 && Roc > 0 && Roc < 1 && delta > 0)) return NaN;
  return (etaAbs * lambdaPump * -Math.log(Roc)) / (lambda * delta);
}

/** Front-to-back temperature rise η_h I_abs d/(2κ) of a disk heated uniformly and cooled through its back face, K. */
export function diskTemperatureRise(absorbedIntensity: number, heatFraction: number, thickness: number, kappa: number): number {
  if (!(absorbedIntensity >= 0 && heatFraction >= 0 && heatFraction <= 1 && thickness > 0 && kappa > 0)) return NaN;
  return (heatFraction * absorbedIntensity * thickness) / (2 * kappa);
}

/** Yttrium sites in YAG, 1.38e22 cm⁻³ in 1/m³: 1 at.% doping = 1.38e20 ions/cm³ (Koechner, Solid-State Laser Engineering, ch. 2). */
export const YAG_SITES = 1.38e28;

export interface ThinDiskInputs {
  /** Disk thickness and pump-spot diameter (top hat, mode of equal area), m. */
  thickness: number;
  spotDiameter: number;
  /** Yb doping as a fraction of the Y sites (0.1 = 10 at.%). */
  doping: number;
  /** Pump passes through the disk M and laser passes per round trip m (rounded to integers). */
  pumpPasses: number;
  laserPasses: number;
  /** Incident pump power, W. */
  pump: number;
  /** Output-coupler reflectance (the disk is the rear mirror) and other loss per round trip as a fraction of power. */
  R_oc: number;
  otherLoss: number;
  /** Share of the pump light that the laser beam collects, 0 to 1 (1: the beam uses the whole pumped area). Scales the slope only. */
  overlap: number;
  /** Laser and pump wavelength, m. */
  lambda: number;
  lambdaP: number;
  /** Reflectivity of the pump optics per pump pass, and measured share of the pump left over while lasing (0: calculate it). */
  pumpReflectivity: number;
  leftover: number;
  /** Cross-sections at λ (emission, absorption) and at λ_p (absorption, emission), m². */
  sigmaE: number;
  sigmaA: number;
  sigmaAP: number;
  sigmaEP: number;
  /** Upper-level lifetime, s; heat fraction of the absorbed pump; conductivity, W/(m K). */
  tau: number;
  heatFraction: number;
  kappa: number;
}

/**
 * Yb:YAG thin-disk laser (the page's chain, kept in one place): threshold inversion with reabsorption, pump absorption at
 * the threshold inversion after M passes, threshold pump power, slope efficiency, output power and the front-to-back
 * temperature rise of the disk. `pTh` and `pOut` are NaN when the threshold inversion bleaches the pump (β ≥ β_bleach), when
 * the measured leftover pump is more than the pump optics alone would leave, or when spontaneous emission prevents lasing.
 * Model tier: textbook (see the module header). The round-trip loss is δ = −ln R_oc plus the other loss.
 */
export function thinDiskLaser(p: ThinDiskInputs) {
  const N = p.doping * YAG_SITES;
  const M = Math.round(p.pumpPasses);
  const m = Math.round(p.laserPasses);
  const otherLoss = logarithmicLoss(p.otherLoss); // −ln(1 − f) of power per round trip
  const area = Math.PI * (p.spotDiameter / 2) ** 2;
  const delta = roundTripLoss(1, p.R_oc, otherLoss / 2);
  const beta = thresholdInversion(delta, m, p.thickness, N, p.sigmaE, p.sigmaA);
  const betaTr = p.sigmaA / (p.sigmaA + p.sigmaE);
  const betaBleach = p.sigmaAP / (p.sigmaAP + p.sigmaEP);
  const alphaUnpumped = pumpAbsorption(N, p.sigmaAP, p.sigmaEP, 0);
  const atThreshold = p.leftover > 0 ? absorptionFromLeftover(p.leftover, p.thickness, M, p.pumpReflectivity) : pumpAbsorption(N, p.sigmaAP, p.sigmaEP, beta);
  const alphaTh = beta <= 1 ? atThreshold : NaN;
  const etaAbs = multipassAbsorption(alphaTh, p.thickness, M, p.pumpReflectivity);
  const left = leftoverPump(alphaTh, p.thickness, M, p.pumpReflectivity);
  const ase = beta <= 1 ? aseFactor(gainCoefficient(N, beta, p.sigmaE, p.sigmaA), p.spotDiameter / 2) : NaN;
  const threshold = ase * quasiThreeLevelThreshold(N, p.thickness, beta, area, p.lambdaP, p.tau, etaAbs);
  const pTh = Number.isFinite(threshold) ? threshold : NaN;
  const slope = p.overlap * quasiThreeLevelSlope(etaAbs, p.lambdaP, p.lambda, p.R_oc, delta);
  const pOut = Number.isFinite(pTh) ? Math.max(0, slope * (p.pump - pTh)) : NaN;
  const absorbedIntensity = (etaAbs * p.pump) / area;
  const dT = diskTemperatureRise(absorbedIntensity, p.heatFraction, p.thickness, p.kappa);
  return { N, M, area, delta, beta, betaTr, betaBleach, alphaUnpumped, alphaTh, etaAbs, left, ase, pTh, slope, pOut, absorbedIntensity, dT };
}

/** Why `thinDiskLaser` gives no threshold, or null when it does. */
export function noThresholdReason(op: ReturnType<typeof thinDiskLaser>, p: Pick<ThinDiskInputs, "leftover" | "pumpReflectivity">): string | null {
  if (Number.isFinite(op.pTh)) return null;
  const most = p.pumpReflectivity ** op.M;
  if (op.beta <= 1 && p.leftover > 0 && p.leftover >= most) {
    return `The pump mirrors alone leave at most ${(most * 100).toPrecision(4)} % of the pump after ${op.M} passes. The measured leftover pump is not below that, so the disk would absorb nothing.`;
  }
  if (op.ase === Infinity) {
    return "The gain across the pump spot is so high that amplified spontaneous emission empties the upper level: the laser cannot reach threshold. Use a smaller pump spot, a lower loss or more laser passes.";
  }
  return `Threshold needs an inversion above ${(op.betaBleach * 100).toPrecision(4)} %, where the pump is no longer absorbed: the laser cannot reach threshold. Lower the loss, add laser passes or use a thicker or more heavily doped disk.`;
}

/** Warning when amplified spontaneous emission more than doubles the loss of excited ions, or null. */
export function aseWarning(ase: number): string | null {
  if (!(ase > 2 && ase < Infinity)) return null;
  return `Amplified spontaneous emission raises the threshold ${ase.toPrecision(3)} times. With so much gain across the pump spot this is a rough estimate: it depends on the disk edge and on an undoped cap, which are not included.`;
}
