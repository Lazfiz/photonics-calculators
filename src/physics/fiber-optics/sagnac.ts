/**
 * Sagnac interferometers in fibre: the interferometric fibre-optic gyroscope (I-FOG) and the fibre loop mirror.
 * SI units: lengths and wavelengths in m, rates in rad/s, powers in W.
 * Model tier: textbook (ideal reciprocal I-FOG with a ±π/2 square or a sine modulation, shot-noise limit; lossless or uniformly lossy
 * 2×2 coupler; maximum-contrast birefringent loop).
 *
 * Sources:
 * - Sagnac phase Δφ = 2πLDΩ/(λc) for a coil of fibre length L wound on diameter D. It doesn't depend on the fibre
 *   index (H. J. Arditty, H. C. Lefèvre, Opt. Lett. 6, 401 (1981), doi:10.1364/OL.6.000401). Transit time n_g·L/c
 *   and proper frequency f_p = c/(2n_g·L) (H. C. Lefèvre, The Fiber-Optic Gyroscope, 2nd ed., Artech House 2014,
 *   §2.1, §3.2).
 * - Photon-noise limit at the ±π/2 bias point: σ_φ = √(2hν/(η·P_d)) rad/√Hz in a 1 Hz (one-sided) bandwidth, P_d the
 *   mean detected power (Lefèvre §3.1). Counting photons over τ gives the same: σ_φ(τ) = 1/√n = √(hν/(η·P_d·τ)).
 * - Intensity noise of a broadband source: one-sided relative intensity noise 1/Δν, Δν = cΔλ/λ² the spectral width (M. Miranda,
 *   N. Takei, Y. Miyazawa, M. Kozuma, Sensors 23, 4442 (2023), doi:10.3390/s23094442, eq. 13a with η = 1). For a square-wave bias of
 *   depth φ the phase noise is √(1/Δν)·(1 + cos φ)/sin φ, so √(1/Δν) at ±π/2. It does not depend on the power.
 * - Sine modulation I = P₀(1 + cos(φ sin ωt + Δφ))/2, demodulated with sin ωt: signal P₀·J₁(φ)·Δφ, noise from the mean of I·sin² (shot)
 *   and I²·sin² (source) over a period. Both are lowest at a depth of 2.70 rad (Miranda et al. 2023, eqs. 13 and 15, Table 1).
 * - Angle random walk N is defined by the Allan variance σ²(τ) = N²/τ, i.e. N² is the two-sided rate PSD (IEEE Std
 *   952-1997, Annex C, doi:10.1109/IEEESTD.1998.86153). From a one-sided ASD: N = ASD/√2; in °/√h, (°/h)/√Hz ÷ 60.
 * - Loop mirror with a lossless coupler of power coupling k: R = 4k(1 − k), T = (1 − 2k)² (D. B. Mortimore,
 *   J. Lightwave Technol. 6, 1217 (1988), doi:10.1109/50.4119).
 * - Birefringent loop: when the counter-propagating waves cross a section of birefringence B and length L on opposite
 *   axes, they differ in phase by Δφ = 2πBL/λ and T = (1 − 2k)² + 4k(1 − k) sin²(Δφ/2) for either input polarization.
 *   With k = ½ this is the polarization-independent comb T = sin²(πBL/λ) of X. Fang, R. O. Claus, Opt. Lett. 20, 2146
 *   (1995), doi:10.1364/OL.20.002146.
 */
import { c, h } from "../constants";
import { besselJ } from "../math";

/** Earth's sidereal rotation rate, rad/s (IERS Conventions 2010, nominal ω = 7.292115e-5). */
export const EARTH_ROTATION_RATE = 7.292115e-5;
/** rad/s → °/h. */
export const RAD_PER_S_TO_DEG_PER_H = (180 / Math.PI) * 3600;

/** Sagnac scale factor S = Δφ/Ω = 2πLD/(λc), in s (rad of phase per rad/s). NaN outside L, D, λ > 0. */
export function sagnacScaleFactor(fiberLength: number, coilDiameter: number, lambda: number): number {
  return fiberLength > 0 && coilDiameter > 0 && lambda > 0
    ? (2 * Math.PI * fiberLength * coilDiameter) / (lambda * c)
    : NaN;
}

/** Light transit time through the coil, n_g·L/c, s. */
export function transitTime(fiberLength: number, groupIndex: number): number {
  return fiberLength > 0 && groupIndex >= 1 ? (groupIndex * fiberLength) / c : NaN;
}

/** Proper (eigen) frequency of the coil, 1/(2τ), Hz: the usual bias-modulation frequency (Lefèvre §3.2). */
export function properFrequency(fiberLength: number, groupIndex: number): number {
  return 1 / (2 * transitTime(fiberLength, groupIndex));
}

/** Shot-noise phase noise √(2hν/(η·P_d)) at the ±π/2 bias point, rad/√Hz (1 Hz one-sided bandwidth). */
export function shotNoisePhase(detectedPower: number, lambda: number, quantumEfficiency = 1): number {
  return detectedPower > 0 && lambda > 0 && quantumEfficiency > 0 && quantumEfficiency <= 1
    ? Math.sqrt((2 * h * c) / (lambda * quantumEfficiency * detectedPower))
    : NaN;
}

/** Phase noise at the ±π/2 bias point from the intensity noise of a broadband source, √(λ²/(cΔλ)), rad/√Hz; Δλ its spectral width, m. */
export function sourceNoisePhase(lambda: number, spectralWidth: number): number {
  return lambda > 0 && spectralWidth > 0 ? lambda / Math.sqrt(c * spectralWidth) : NaN;
}

/**
 * Phase noise with a sine modulation of depth φ (rad, of the phase difference), divided by the phase noise of a ±π/2 square modulation
 * with the same light: shot √((1 + J₀(φ) − J₂(φ))/2)/J₁(φ), source √(¾ + J₀(φ) − J₂(φ) + (J₀(2φ) − J₂(2φ))/4)/J₁(φ).
 */
export function sineModulationNoise(depth: number): { shot: number; source: number } {
  const d = (x: number) => besselJ(0, x) - besselJ(2, x);
  const signal = besselJ(1, depth);
  return depth > 0 && signal > 0
    ? { shot: Math.sqrt((1 + d(depth)) / 2) / signal, source: Math.sqrt(0.75 + d(depth) + d(2 * depth) / 4) / signal }
    : { shot: NaN, source: NaN };
}

/** Noise-equivalent rotation rate σ_φ/S, (rad/s)/√Hz. */
export function noiseEquivalentRate(phaseNoise: number, scaleFactor: number): number {
  return phaseNoise / scaleFactor;
}

/**
 * Angle random walk N in °/√h (IEEE Std 952 Allan definition) from a one-sided rate ASD in (rad/s)/√Hz:
 * ASD/√2 in (°/h)/√Hz, ÷ 60. Datasheets that divide the one-sided ASD by 60 alone quote √2 more.
 */
export function angleRandomWalkDegPerRootHour(rateNoise: number): number {
  return (rateNoise * RAD_PER_S_TO_DEG_PER_H) / (60 * Math.SQRT2);
}

/** Fibre-loop-mirror reflectance 4k(1 − k)·τ for an isotropic loop; τ is the lumped power transmission (coupler, loop). */
export function loopMirrorReflectance(k: number, transmission = 1): number {
  return k >= 0 && k <= 1 && transmission >= 0 && transmission <= 1 ? 4 * k * (1 - k) * transmission : NaN;
}

/**
 * Fibre-loop-mirror transmittance τ·[(1 − 2k)² + 4k(1 − k) sin²(Δφ/2)], Δφ the phase between the counter-propagating
 * waves (0 for an isotropic loop). R = τ − T.
 */
export function loopMirrorTransmittance(k: number, deltaPhi = 0, transmission = 1): number {
  if (!(k >= 0 && k <= 1 && transmission >= 0 && transmission <= 1)) return NaN;
  const s = Math.sin(deltaPhi / 2);
  return transmission * ((1 - 2 * k) ** 2 + 4 * k * (1 - k) * s * s);
}

/** Phase 2πBL/λ between waves that cross a birefringent section (B, length L) on opposite axes. */
export function birefringentPhase(birefringence: number, length: number, lambda: number): number {
  return lambda > 0 ? (2 * Math.PI * birefringence * length) / lambda : NaN;
}

/** Comb period λ²/(B·L) of a birefringent loop mirror, m (phase birefringence, no birefringence dispersion). */
export function loopCombPeriod(birefringence: number, length: number, lambda: number): number {
  return birefringence > 0 && length > 0 ? (lambda * lambda) / (birefringence * length) : NaN;
}

/** Every figure of the I-FOG page: S, detected power, phase noise (shot noise, plus source noise if a spectral width is given), Earth-rate phase, rate noise, ARW, τ, f_p, turns, π/2 rate. lossDb is taken at the ±π/2 bias; sineDepth replaces the square modulation by a sine; sourceNoiseLeft is the amplitude of the source noise relative to √(1/Δν). */
export function gyroSummary(
  fiberLength: number, coilDiameter: number, lambda: number, groupIndex: number,
  sourcePower: number, lossDb: number, quantumEfficiency: number, spectralWidth?: number,
  sineDepth?: number, sourceNoiseLeft = 1,
) {
  const S = sagnacScaleFactor(fiberLength, coilDiameter, lambda);
  const Pd = sourcePower * 10 ** (-lossDb / 10);
  const factor = sineDepth === undefined ? { shot: 1, source: 1 } : sineModulationNoise(sineDepth);
  const shot = factor.shot * shotNoisePhase(Pd, lambda, quantumEfficiency);
  const source = spectralWidth === undefined ? 0 : factor.source * sourceNoiseLeft * sourceNoisePhase(lambda, spectralWidth);
  const sigma = Math.hypot(shot, source);
  const rate = noiseEquivalentRate(sigma, S);
  return {
    S, Pd, sigma, source,
    phaseEarth: S * EARTH_ROTATION_RATE,
    rateDegH: rate * RAD_PER_S_TO_DEG_PER_H,
    arw: angleRandomWalkDegPerRootHour(rate),
    tau: transitTime(fiberLength, groupIndex),
    fp: properFrequency(fiberLength, groupIndex),
    turns: fiberLength / (Math.PI * coilDiameter),
    maxRateDegS: ((Math.PI / (2 * S)) * 180) / Math.PI, // rate at which the Sagnac phase reaches π/2
  };
}

/** Longest comb period the loop-mirror page draws, m; a longer comb is flat across the plotted band. */
export const COMB_MAX_PERIOD = 200e-9;

/** Loop-mirror page figures: lumped transmission τ, isotropic R and T, comb period, T extrema over Δφ ∈ {0, π} and the extinction, dB. */
export function loopMirrorSummary(k: number, lossDb: number, birefringence: number, length: number, lambda: number) {
  const tau = 10 ** (-lossDb / 10);
  const R = loopMirrorReflectance(k, tau);
  const T = loopMirrorTransmittance(k, 0, tau);
  const period = loopCombPeriod(birefringence, length, lambda);
  const tMin = loopMirrorTransmittance(k, 0, tau), tMax = loopMirrorTransmittance(k, Math.PI, tau);
  const extinction = tMin > 0 ? 10 * Math.log10(tMax / tMin) : Infinity;
  return { tau, R, T, period, tMax, tMin, extinction };
}
