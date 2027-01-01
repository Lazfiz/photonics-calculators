/**
 * Secondary-electron multipliers: discrete dynode chains (PMT), continuous channels (MCP, channel photomultiplier)
 * and the noise they add. SI units except where a name says otherwise. Invalid inputs give NaN.
 *
 * - Dynode chain: G = δ₁·δ₂·…·δₙ, and with Poisson secondary emission at each stage the noise figure is
 *   F = 1 + 1/δ₁ + 1/(δ₁δ₂) + … + 1/(δ₁…δₙ), which tends to δ/(δ − 1) for n equal stages. Hamamatsu Photonics,
 *   Photomultiplier Tubes: Basics and Applications, 4th ed. (2017), §4.3.7, Eq. 4-25 to 4-32.
 * - Channel gain (Eberhardt's model): the radial energy of the secondaries grows with the energy of the impact, so an
 *   electron always lands β channel diameters further on and a channel of length-to-diameter ratio α has n = α/β stages
 *   at every voltage. Each multiplies by (V/(n·V_c))^k, the first by γ(V_in/V_c)^k: the gain is a power k(n − 1) of the
 *   voltage, as measured. E. H. Eberhardt, Gain model for microchannel plates, Appl. Opt. 18, 1418 (1979),
 *   doi:10.1364/AO.18.001418, eq. (7), (13), (14), (17). β and V_c depend on the glass and its treatment: 2.45 to 2.72 and
 *   26.7 to 32.2 V for one plate from delivery to sealed tube (Table I).
 * - Space charge at the channel output caps the gain; the saturated gain scales with the bore, about 10⁸ for a 1 mm
 *   channel and 10⁶ for 10 µm. J. L. Wiza, Microchannel plate detectors, Nucl. Instrum. Methods 162, 587 (1979),
 *   doi:10.1016/0029-554X(79)90734-1, §2.2.
 */

import { c, h, q } from "../constants";
import { GAUSSIAN_FWHM_PER_SIGMA } from "../math";

/** FWHM of a Gaussian in units of its standard deviation, 2√(2 ln 2). */
export const FWHM_PER_SIGMA = GAUSSIAN_FWHM_PER_SIGMA;

/** Saturated gain of a 1 mm channel (Wiza 1979, §2.2); it scales with the channel diameter. */
export const SATURATED_GAIN_PER_MM = 1e8;

function validDeltas(deltas: readonly number[]): boolean {
  return deltas.every((d) => d > 0 && Number.isFinite(d));
}

/** n equal stages of yield δ. */
export function uniformDynodes(delta: number, stages: number): number[] {
  return Number.isInteger(stages) && stages >= 0 ? Array.from({ length: stages }, () => delta) : [];
}

/** Gain δ₁·δ₂·…·δₙ of a dynode chain. */
export function dynodeGain(deltas: readonly number[]): number {
  return validDeltas(deltas) ? deltas.reduce((g, d) => g * d, 1) : NaN;
}

/** Noise figure 1 + 1/δ₁ + 1/(δ₁δ₂) + … + 1/(δ₁…δₙ) of a chain with Poisson secondary emission. */
export function dynodeExcessNoise(deltas: readonly number[]): number {
  if (!validDeltas(deltas)) return NaN;
  let f = 1;
  let gain = 1;
  for (const d of deltas) {
    gain *= d;
    f += 1 / gain;
  }
  return f;
}

/**
 * SNR of a multiplied photocurrent in bandwidth B (Hz): R_s/√(2B·(R_s + R_d)·F). Rates are photoelectrons per
 * second at the cathode, so the gain cancels (Hamamatsu, Eq. 4-29). The dark level is taken as known; subtracting a
 * measured one adds R_d again (Eq. 4-32).
 */
export function analogSnr(signalRate: number, darkRate: number, bandwidth: number, excessNoise: number): number {
  if (!(signalRate >= 0 && darkRate >= 0 && bandwidth > 0 && excessNoise >= 1)) return NaN;
  const variance = 2 * bandwidth * (signalRate + darkRate) * excessNoise;
  return variance > 0 ? signalRate / Math.sqrt(variance) : NaN;
}

/** Counting SNR R_s·T/√((R_s + R_d)·T) over a gate T (s), Poisson counts, dark rate known. */
export function photonCountingSnr(signalRate: number, darkRate: number, gate: number): number {
  if (!(signalRate >= 0 && darkRate >= 0 && gate > 0)) return NaN;
  const counts = (signalRate + darkRate) * gate;
  return counts > 0 ? (signalRate * gate) / Math.sqrt(counts) : NaN;
}

/** Anode radiant sensitivity QE·qλ/(hc)·G (A/W) at wavelength λ (m). */
export function anodeSensitivity(quantumEfficiency: number, wavelength: number, gain: number): number {
  if (!(quantumEfficiency >= 0 && quantumEfficiency <= 1 && wavelength > 0 && gain >= 0)) return NaN;
  return ((quantumEfficiency * q * wavelength) / (h * c)) * gain;
}

/** Noise figure 1 + (σ/μ)² of a single-electron pulse-height distribution given its relative FWHM (Gaussian shape). */
export function excessNoiseFromFwhm(relativeFwhm: number): number {
  return relativeFwhm >= 0 && Number.isFinite(relativeFwhm) ? 1 + (relativeFwhm / FWHM_PER_SIGMA) ** 2 : NaN;
}

/** Relative FWHM 2√(2 ln 2)·√(F/N) of the charge from N photoelectrons (Poisson photoelectrons, noise figure F). */
export function pulseResolutionFwhm(photoelectrons: number, excessNoise: number): number {
  return photoelectrons > 0 && excessNoise >= 1 ? FWHM_PER_SIGMA * Math.sqrt(excessNoise / photoelectrons) : NaN;
}

/** Exponent k of the secondary-electron yield (V/V_c)^k: Eberhardt takes 0.75, between Guest's 1 and Schagen's 0.5. */
export const CHANNEL_YIELD_EXPONENT = 0.75;

/** Number of stages α/β along the channel, the same at every voltage: α = L/d, β the stage length in channel diameters. */
export function channelStages(ldRatio: number, stageSpacing: number): number {
  return ldRatio > 0 && stageSpacing > 0 ? ldRatio / stageSpacing : NaN;
}

/** Gain per stage (V/(n·V_c))^k: V the channel voltage, V_c the energy (V) at which one electron frees one. */
export function channelStageGain(voltage: number, stages: number, crossover: number): number {
  return voltage > 0 && stages > 0 && crossover > 0 ? (voltage / (stages * crossover)) ** CHANNEL_YIELD_EXPONENT : NaN;
}

/** Gain γ·(V_in/V_c)^k of the first stage: γ the open-area ratio, V_in the energy (eV) of the arriving electrons. */
export function channelInputGain(inputEnergy: number, crossover: number, openAreaRatio: number): number {
  return inputEnergy > 0 && crossover > 0 && openAreaRatio > 0 ? openAreaRatio * (inputEnergy / crossover) ** CHANNEL_YIELD_EXPONENT : NaN;
}

/** Channel gain δ₁·δ^(n−1) of Eberhardt's model (Appl. Opt. 18, 1418 (1979), eq. 13 and 17). */
export function channelGain(voltage: number, stages: number, crossover: number, inputGain: number): number {
  return inputGain > 0 ? inputGain * channelStageGain(voltage, stages, crossover) ** (stages - 1) : NaN;
}

/** Number of stages with the largest gain at voltage V: the root of ln(V/(n·V_c)) = (n − 1)/n; NaN when V ≤ V_c. */
export function optimumChannelStages(voltage: number, crossover: number): number {
  const ratio = voltage / crossover;
  if (!(ratio > 1 && Number.isFinite(ratio))) return NaN;
  let lo = 1, hi = ratio;
  for (let i = 0; i < 100; i++) {
    const n = (lo + hi) / 2;
    if (Math.log(ratio / n) > (n - 1) / n) lo = n;
    else hi = n;
  }
  return (lo + hi) / 2;
}

/** Unsaturated gain G^N of N identical plates in a stack; NaN when it overflows. */
export function stackedGain(plateGain: number, plates: number): number {
  if (!(plateGain >= 0 && Number.isInteger(plates) && plates >= 1)) return NaN;
  const g = plateGain ** plates;
  return Number.isFinite(g) ? g : NaN;
}

/** Space-charge saturated gain of a channel of diameter d (m): 10⁸ × d/1 mm. */
export function saturatedChannelGain(diameter: number): number {
  return diameter > 0 ? SATURATED_GAIN_PER_MM * (diameter / 1e-3) : NaN;
}

/** Centre-to-centre pitch d·√(π/(2√3·OAR)) of circular channels on a hexagonal lattice with open-area ratio OAR. */
export function hexagonalPitch(diameter: number, openAreaRatio: number): number {
  if (!(diameter > 0 && openAreaRatio > 0 && openAreaRatio <= Math.PI / (2 * Math.sqrt(3)))) return NaN;
  return diameter * Math.sqrt(Math.PI / (2 * Math.sqrt(3) * openAreaRatio));
}
