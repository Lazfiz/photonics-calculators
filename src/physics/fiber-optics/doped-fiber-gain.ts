/**
 * Rare-earth-doped fibre amplifiers and lasers. SI units: wavelengths in m, powers in W, cross-sections in m²,
 * densities in m⁻³, lengths in m, lifetimes in s.
 * Model tier: textbook (homogeneously broadened two-level system, co-propagating pump and signals, no ASE
 * self-saturation, no excited-state absorption or clustering; the intensity is taken as uniform over the doped area,
 * the overlap Γ scaling each beam's cross-sections).
 *
 * Sources:
 * - Two-level rate equations: C. R. Giles, E. Desurvire, J. Lightwave Technol. 9, 271 (1991), doi:10.1109/50.65886,
 *   α = Γσ_aN and g* = Γσ_eN are eq. (11); steady-state n₂/N (eq. (19)) =
 *   Σ_k Γ_kσ_akP_k/(hν_kA) / (1/τ + Σ_k Γ_k(σ_ak + σ_ek)P_k/(hν_kA)); dP_k/dz = Γ_k(σ_ek n₂ − σ_ak n₁)P_k is
 *   eq. (20) with ASE and loss dropped. The intrinsic saturation power hνA/(Γ(σ_a + σ_e)τ) follows from
 *   ζ = πb²_eff n̄_t/τ = P_sat(α + g*)/hν (unnumbered text after eq. (20), p. 276).
 * - Closed form of those equations: A. A. M. Saleh, R. M. Jopson, J. D. Evankow, J. Aspell, IEEE Photon. Technol.
 *   Lett. 2, 714 (1990), doi:10.1109/68.60769. With photon fluxes Q_k = P_k/(hν_k), α_k = Γ_kσ_akN, g_k = Γ_kσ_ekN
 *   and ζ = NA/τ, every beam obeys Q_k(L) = Q_k(0)·exp((α_k + g_k)(Q_in − Q_out)/ζ − α_kL), a single equation for the
 *   total output flux Q_out.
 * - Noise figure: NF = (1 + 2n_ASE)/G with n_ASE = G∫₀ᴸ Γσ_e n₂(z)/G(z) dz photons per mode, which is
 *   1/G + 2n_sp(G − 1)/G for a uniform inversion (Desurvire, Erbium-Doped Fiber Amplifiers, Wiley 1994, ch. 2).
 * - Laser output coupling: W. W. Rigrod, J. Appl. Phys. 36, 2487 (1965), doi:10.1063/1.1714517 (standing wave,
 *   homogeneous gain of any size, mirror reflectances R₁ and R₂).
 */

import { c, h, N_A } from "../constants";
import { besselK } from "../math";
import { DB_PER_E_FOLD, lp01Mode, vNumber, type StepIndexFiber } from "./macro-bending-loss";

/** Silica density (kg/m³) for converting a weight fraction into an ion density. */
export const SILICA_DENSITY = 2201;

/** Cross-sections at one wavelength. */
export interface CrossSection {
  /** Wavelength, m. */
  readonly lambda: number;
  /** Absorption cross-section, m². */
  readonly sigmaA: number;
  /** Emission cross-section, m². */
  readonly sigmaE: number;
}

export interface DopantPreset {
  readonly id: "Er" | "Yb" | "Tm" | "Ho";
  readonly name: string;
  readonly host: string;
  /** Where the cross-sections and lifetime come from. */
  readonly source: string;
  /** Molar mass of the ion, kg/mol. */
  readonly molarMass: number;
  /** Upper-state (metastable) lifetime, s. */
  readonly tau: number;
  readonly pumps: readonly CrossSection[];
  readonly signals: readonly CrossSection[];
}

/**
 * Measured cross-sections for the ions a two-level model describes (Er pumped at 980 nm, where the ⁴I₁₁/₂ level
 * empties in µs, or in band at 1480 nm; Yb; Tm pumped in band, ³H₆ ↔ ³F₄ only, so not at 790 nm; Ho pumped in band, ⁵I₈ ↔ ⁵I₇). Real fibres vary with the host glass by tens of percent: use the fibre's
 * own data where there is any.
 * - Er³⁺ in GeO₂–Al₂O₃–SiO₂: W. L. Barnes, R. I. Laming, E. J. Tarbox, P. R. Morkel, IEEE J. Quantum Electron. 27, 1004
 *   (1991), doi:10.1109/3.83335. σ_a(980) 1.7 ± 0.3e-25 m² (Table V); 1480 and 1550 nm read from Fig. 6(c), ±0.15e-25 m² reading
 *   error on an absolute scale good to ±20 % (Table VI);
 *   τ 10.2 ms (p. 1005: the same as their Al₂O₃–SiO₂ fibre). No σ_e is given at 980 nm, where it is negligible.
 * - Yb³⁺ in aluminosilicate: M. A. Melkumov, I. A. Bufetov, K. S. Kravtsov, A. V. Shubin, E. M. Dianov, Quantum Electron.
 *   34, 843 (2004), doi:10.1070/QE2004v034n09ABEH002688; values from the authors' full report, arXiv:1502.02885,
 *   Appendix 2 (pm² = 1e-24 m²) and τ 0.83 ms (Table 1).
 * - Tm³⁺ in Al/La-codoped silica (fibre "Tm1"): S. D. Agger, J. H. Povlsen, Opt. Express 14, 50 (2006),
 *   doi:10.1364/OPEX.14.000050. σ_a(1600) 3.5 ± 0.1e-25 m² and σ_e/σ_a(1600) 0.10 ± 0.02 (p. 53), σ_e/σ_a(1740) 1.20 ± 0.02
 *   (p. 54), τ(³F₄) 650 µs (p. 52). σ_a(1740) and both σ at 1900 nm come from the vector data of Figs. 3 and 4 (the two
 *   figures agree to ±0.05e-25 m²; Fig. 4 gives 3.395/2.830 = 1.20 at 1740 nm). The emission curve is only defined
 *   over 1580–2060 nm.
 * - Ho³⁺ in silica (iXblue HDF-PM-8-130; co-dopants not stated): J. Le Gouët, F. Gustave, P. Bourdon, T. Robin, A. Laurent,
 *   B. Cadier, Opt. Express 28, 22307 (2020), doi:10.1364/OE.394011; values from arXiv:2003.14188v1. Text: σ_a(1946) peak
 *   4.3 ± 0.2e-25 m² (fibre #2), σ_e peak 6.0 ± 0.4e-25 m² (σ_e/σ_a peaks 1.40 ± 0.06, measured gain, not McCumber),
 *   σ_e(1995) = (58/57)·4.3 = 4.38e-25 m², σ_a/σ_e(1908) 1.9/1.6e-25 m², τ(⁵I₇) 0.7 ± 0.1 ms. σ_e(1946) and both σ at
 *   1995 and 2120 nm are read from the raster Fig. 1 (axes calibrated on its gridlines; the reading reproduces the five
 *   text values to ±0.05e-25 m²; 2120 nm sits on a steep edge, ±0.1e-25 m²). Ion pairs (15 %) are not modelled.
 */
export const DOPANT_PRESETS: readonly DopantPreset[] = [
  {
    id: "Er", name: "Erbium (Er³⁺)", host: "alumino-germanosilicate", source: "Barnes et al. 1991", molarMass: 0.167259, tau: 10.2e-3,
    pumps: [
      { lambda: 980e-9, sigmaA: 1.7e-25, sigmaE: 0 },
      { lambda: 1480e-9, sigmaA: 1.7e-25, sigmaE: 0.5e-25 },
    ],
    signals: [{ lambda: 1550e-9, sigmaA: 2.2e-25, sigmaE: 3.0e-25 }],
  },
  {
    id: "Yb", name: "Ytterbium (Yb³⁺)", host: "aluminosilicate", source: "Melkumov et al. 2004", molarMass: 0.173045, tau: 0.83e-3,
    pumps: [{ lambda: 976e-9, sigmaA: 2.69e-24, sigmaE: 2.97e-24 }],
    signals: [{ lambda: 1064e-9, sigmaA: 5.7e-27, sigmaE: 3.1e-25 }],
  },
  {
    id: "Tm", name: "Thulium (Tm³⁺)", host: "Al/La-codoped silica", source: "Agger & Povlsen 2006", molarMass: 0.168934, tau: 0.65e-3,
    pumps: [{ lambda: 1600e-9, sigmaA: 3.5e-25, sigmaE: 0.35e-25 }],
    // The first signal is the amplifier pages' preset.
    signals: [
      { lambda: 1900e-9, sigmaA: 0.17e-25, sigmaE: 2.84e-25 },
      { lambda: 1740e-9, sigmaA: 2.83e-25, sigmaE: 3.40e-25 },
    ],
  },
  {
    id: "Ho", name: "Holmium (Ho³⁺)", host: "silica", source: "Le Gouët et al. 2020", molarMass: 0.16493, tau: 0.7e-3,
    pumps: [
      { lambda: 1908e-9, sigmaA: 1.9e-25, sigmaE: 1.6e-25 },
      { lambda: 1946e-9, sigmaA: 4.3e-25, sigmaE: 5.9e-25 },
    ],
    // The first signal (the paper's 2120 nm laser line) is the amplifier pages' preset.
    signals: [
      { lambda: 2120e-9, sigmaA: 0.18e-25, sigmaE: 1.30e-25 },
      { lambda: 1995e-9, sigmaA: 1.93e-25, sigmaE: 4.38e-25 },
    ],
  },
];

export const photonEnergy = (lambda: number) => (h * c) / lambda;

/**
 * Fraction of the LP01 power inside the core, which is the overlap Γ of a core doped uniformly to its edge (weakly
 * guiding): Γ = 1 − (U²/V²)(1 − K₀²(W)/K₁²(W)) (D. Gloge, Appl. Opt. 10, 2252 (1971), doi:10.1364/AO.10.002252).
 * NaN below V = 0.5 (see MIN_V).
 */
export function coreOverlap(f: StepIndexFiber, lambda: number): number {
  const { U, V, W } = lp01Mode(vNumber(f, lambda));
  if (!Number.isFinite(U) || !Number.isFinite(W)) return NaN;
  const k = besselK(0, W) / besselK(1, W);
  return 1 - ((U * U) / (V * V)) * (1 - k * k);
}

/** Ion density (m⁻³) from a weight fraction in ppm of the ion in silica: ppm·10⁻⁶·ρ·N_A/M. */
export function ionDensityFromWtPpm(ppm: number, molarMass: number, density = SILICA_DENSITY): number {
  return ppm >= 0 && molarMass > 0 ? (ppm * 1e-6 * density * N_A) / molarMass : NaN;
}

/** Small-signal (unpumped) absorption Γσ_aN in dB/m. */
export function absorptionDbPerM(overlap: number, sigmaA: number, N: number): number {
  return DB_PER_E_FOLD * overlap * sigmaA * N;
}

/** Gain Γσ_eNL in dB at full inversion: an upper bound no pump reaches with σ_a > 0 at the pump. */
export function fullInversionGainDb(overlap: number, sigmaE: number, N: number, L: number): number {
  return DB_PER_E_FOLD * overlap * sigmaE * N * L;
}

/** Intrinsic saturation power hνA/(Γ(σ_a + σ_e)τ), W (Giles & Desurvire). */
export function intrinsicSaturationPower(
  lambda: number, area: number, overlap: number, sigmaA: number, sigmaE: number, tau: number,
): number {
  const denom = overlap * (sigmaA + sigmaE) * tau;
  return area > 0 && denom > 0 ? (photonEnergy(lambda) * area) / denom : NaN;
}

/** Doped fibre: ion density N (m⁻³), doped area A (m²), lifetime τ (s). */
export interface DopedFiber {
  readonly N: number;
  readonly area: number;
  readonly tau: number;
}

/** A co-propagating beam: its cross-sections, overlap Γ with the doping and launched power (W). */
export interface Beam extends CrossSection {
  readonly overlap: number;
  readonly power: number;
}

export interface TwoLevelSolution {
  /** Power of each beam at z, W. */
  readonly powers: readonly number[];
  /** Fraction of ions in the upper level at z. */
  readonly inversion: number;
}

const valid = (f: DopedFiber, beams: readonly Beam[], z: number) =>
  f.N >= 0 && f.area > 0 && f.tau > 0 && z >= 0 && Number.isFinite(z) &&
  beams.every((b) => b.lambda > 0 && b.sigmaA >= 0 && b.sigmaE >= 0 && b.overlap >= 0 && b.overlap <= 1 && b.power >= 0);

/**
 * Powers and inversion at z for co-propagating beams in a two-level fibre (Saleh et al. 1990). Solves
 * Σ Q_k e^{(α_k+g_k)x − α_k z} = Q_in − ζx for x = (Q_in − Q_out)/ζ ∈ [0, Q_in/ζ] by bisection (monotonic; 200 steps,
 * relative width 1e-15).
 */
export function twoLevelAt(fiber: DopedFiber, beams: readonly Beam[], z: number): TwoLevelSolution {
  if (!valid(fiber, beams, z)) return { powers: beams.map(() => NaN), inversion: NaN };
  const zeta = (fiber.N * fiber.area) / fiber.tau;
  const a = beams.map((b) => b.overlap * b.sigmaA * fiber.N);
  const g = beams.map((b) => b.overlap * b.sigmaE * fiber.N);
  const Q = beams.map((b) => b.power / photonEnergy(b.lambda));
  const Qin = Q.reduce((s, q) => s + q, 0);
  if (Qin === 0 || zeta === 0) return { powers: beams.map((b) => b.power), inversion: 0 };
  // An unlaunched beam stays at zero; skipping it avoids 0·∞ when its exponent overflows.
  const flux = (q: number, k: number, x: number) => (q === 0 ? 0 : q * Math.exp((a[k] + g[k]) * x - a[k] * z));
  const sum = (x: number) => Q.reduce((s, q, k) => s + flux(q, k, x), 0);
  let lo = 0;
  let hi = Qin / zeta;
  for (let i = 0; i < 200 && hi - lo > 1e-15 * hi; i++) {
    const mid = 0.5 * (lo + hi);
    if (sum(mid) - (Qin - zeta * mid) > 0) hi = mid;
    else lo = mid;
  }
  const x = 0.5 * (lo + hi);
  const Qz = Q.map((q, k) => flux(q, k, x));
  const num = Qz.reduce((s, q, k) => s + a[k] * q, 0);
  const den = zeta + Qz.reduce((s, q, k) => s + (a[k] + g[k]) * q, 0);
  return { powers: Qz.map((q, k) => q * photonEnergy(beams[k].lambda)), inversion: num / den };
}

export interface AmplifierResult {
  /** Output power of each beam, W. */
  readonly powers: readonly number[];
  /** Signal gain P_out/P_in (linear) of the beam at `signalIndex`. */
  readonly gain: number;
  /** Noise figure (linear) of that beam: (1 + 2n_ASE)/G, signal–spontaneous beat limit. */
  readonly noiseFigure: number;
}

/**
 * Amplifier of length L: output powers, the gain of beam `signalIndex`, and its noise figure from the inversion
 * profile (Simpson's rule over `steps` intervals, even).
 */
export function amplifier(fiber: DopedFiber, beams: readonly Beam[], L: number, signalIndex: number, steps = 200): AmplifierResult {
  const out = twoLevelAt(fiber, beams, L);
  const s = beams[signalIndex];
  if (!s || !(s.power > 0) || out.powers.some((p) => Number.isNaN(p))) return { powers: out.powers, gain: NaN, noiseFigure: NaN };
  const G = out.powers[signalIndex] / s.power;
  if (L === 0) return { powers: out.powers, gain: 1, noiseFigure: 1 };
  // Signal absorbed to below 1e-300 of its input: the gain is ~0 and the noise figure undefined.
  if (!(G > 1e-300)) return { powers: out.powers, gain: G, noiseFigure: NaN };
  const n = Math.max(2, steps + (steps % 2));
  const dz = L / n;
  let integral = 0;
  for (let i = 0; i <= n; i++) {
    const at = twoLevelAt(fiber, beams, i * dz);
    const f = (s.overlap * s.sigmaE * fiber.N * at.inversion) / (at.powers[signalIndex] / s.power);
    integral += f * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  }
  integral *= dz / 3;
  const nAse = G * integral;
  return { powers: out.powers, gain: G, noiseFigure: (1 + 2 * nAse) / G };
}

/** Stokes efficiency λ_p/λ_l. */
export const stokesEfficiency = (lambdaPump: number, lambdaLaser: number) =>
  lambdaPump > 0 && lambdaLaser > 0 ? lambdaPump / lambdaLaser : NaN;

/** Efficiency left after the quantum defect: slope efficiency ÷ Stokes efficiency (≤ 1 for a physical laser). */
export const efficiencyBeyondStokes = (slope: number, lambdaPump: number, lambdaLaser: number) =>
  slope / stokesEfficiency(lambdaPump, lambdaLaser);

/**
 * Rigrod output power ÷ saturation power (I_sat·A) of a standing-wave laser: single-pass small-signal gain g₀L
 * (natural log of power), reflectances R₁ (rear, with any internal loss folded in) and R₂ (output coupler),
 * P/P_sat = (1 − R₂)√R₁ (g₀L + ln√(R₁R₂)) / ((√R₁ + √R₂)(1 − √(R₁R₂))); 0 below threshold.
 */
export function rigrodOutput(g0L: number, R1: number, R2: number): number {
  if (!(g0L >= 0) || !(R1 > 0 && R1 <= 1) || !(R2 > 0 && R2 < 1)) return NaN;
  const r = Math.sqrt(R1 * R2);
  const net = g0L + Math.log(r);
  if (net <= 0) return 0;
  return ((1 - R2) * Math.sqrt(R1) * net) / ((Math.sqrt(R1) + Math.sqrt(R2)) * (1 - r));
}

/**
 * Output-coupler reflectance R₂ that maximises the Rigrod output: golden-section search between threshold,
 * R₂ = e^{−2g₀L}/R₁, and 1, where the output is unimodal (to 1e-10 in R₂).
 */
export function optimumOutputCoupler(g0L: number, R1: number): { R2: number; output: number } {
  if (!(g0L > 0) || !(R1 > 0 && R1 <= 1)) return { R2: NaN, output: NaN };
  if (R1 === 1) return { R2: 1, output: g0L }; // lossless rear: any small transmission extracts everything
  const threshold = Math.exp(-2 * g0L) / R1;
  if (threshold >= 1) return { R2: NaN, output: 0 }; // the rear loss alone exceeds the gain
  const phi = (Math.sqrt(5) - 1) / 2;
  let lo = threshold;
  let hi = 1 - 1e-12;
  for (let i = 0; i < 200 && hi - lo > 1e-10; i++) {
    const m1 = hi - phi * (hi - lo);
    const m2 = lo + phi * (hi - lo);
    if (rigrodOutput(g0L, R1, m1) < rigrodOutput(g0L, R1, m2)) lo = m1;
    else hi = m2;
  }
  const R2 = 0.5 * (lo + hi);
  return { R2, output: rigrodOutput(g0L, R1, R2) };
}

/** Inputs of a co-propagating pump + signal amplifier, all SI (signal power in dBm). */
export interface AmplifierSpec {
  /** Doped length, m. */
  readonly length: number;
  /** Launched pump power, W. */
  readonly pumpPower: number;
  /** Input signal power, dBm. */
  readonly signalDbm: number;
  /** Ion density N, m⁻³. */
  readonly N: number;
  /** Doped-core radius, m (area πr²). */
  readonly coreRadius: number;
  readonly overlapPump: number;
  readonly overlapSignal: number;
  readonly pumpLambda: number;
  readonly signalLambda: number;
  readonly sigmaAPump: number;
  readonly sigmaEPump: number;
  readonly sigmaASignal: number;
  readonly sigmaESignal: number;
  /** Upper-state lifetime, s. */
  readonly tau: number;
}

/**
 * Total power out over total power in. The two-level equations conserve photons, not energy, so inputs that move photons
 * to the shorter of the two wavelengths come out above 1. A real amplifier can't do that.
 */
export function powerOutOverIn(beams: readonly Beam[], powersOut: readonly number[]): number {
  return powersOut.reduce((s, p) => s + p, 0) / beams.reduce((s, b) => s + b.power, 0);
}

/** The warning when powerOutOverIn is above 1, or null. */
export function energyCreatedWarning(outOverIn: number): string | null {
  return outOverIn > 1 + 1e-6
    ? `The signal and the leftover pump carry ${outOverIn.toPrecision(4)} times more power than enters: these cross-sections move photons to the shorter of the two wavelengths, which a real amplifier can't do. Check both wavelengths and the cross-sections.`
    : null;
}

/** Results of {@link amplifierSummary}; gains and the noise figure in dB, powers in W, absorption in dB/m. */
export interface AmplifierSummary {
  readonly gainDb: number;
  readonly outputDbm: number;
  readonly pumpOut: number;
  readonly noiseFigureDb: number;
  readonly fullInversionDb: number;
  readonly alphaPumpDbPerM: number;
  readonly alphaSignalDbPerM: number;
  readonly signalSaturationPower: number;
  readonly n2In: number;
  readonly n2Out: number;
  /** Signal and pump power out over the power put in. */
  readonly powerOutOverIn: number;
}

/** The amplifier page's headline numbers: gain, output, noise figure, absorption, saturation power and inversion. */
export function amplifierSummary(s: AmplifierSpec): AmplifierSummary {
  const fiber: DopedFiber = { N: s.N, area: Math.PI * s.coreRadius ** 2, tau: s.tau };
  const beams: Beam[] = [
    { lambda: s.pumpLambda, sigmaA: s.sigmaAPump, sigmaE: s.sigmaEPump, overlap: s.overlapPump, power: s.pumpPower },
    { lambda: s.signalLambda, sigmaA: s.sigmaASignal, sigmaE: s.sigmaESignal, overlap: s.overlapSignal, power: 1e-3 * 10 ** (s.signalDbm / 10) },
  ];
  const amp = amplifier(fiber, beams, s.length, 1);
  const dB = (x: number) => 10 * Math.log10(x);
  return {
    gainDb: dB(amp.gain),
    outputDbm: dB(amp.powers[1] * 1e3),
    pumpOut: amp.powers[0],
    noiseFigureDb: dB(amp.noiseFigure),
    fullInversionDb: fullInversionGainDb(s.overlapSignal, s.sigmaESignal, s.N, s.length),
    alphaPumpDbPerM: absorptionDbPerM(s.overlapPump, s.sigmaAPump, s.N),
    alphaSignalDbPerM: absorptionDbPerM(s.overlapSignal, s.sigmaASignal, s.N),
    signalSaturationPower: intrinsicSaturationPower(s.signalLambda, fiber.area, s.overlapSignal, s.sigmaASignal, s.sigmaESignal, s.tau),
    n2In: twoLevelAt(fiber, beams, 0).inversion,
    n2Out: twoLevelAt(fiber, beams, s.length).inversion,
    powerOutOverIn: powerOutOverIn(beams, amp.powers),
  };
}
