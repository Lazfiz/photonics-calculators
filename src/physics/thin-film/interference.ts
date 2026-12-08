/**
 * Closed forms for multiple-beam interference in one film or etalon: the Airy coefficient of
 * finesse and peak width, and the reflection extrema of a single film.
 *
 * Model tier: Exact for lossless, non-dispersive media at normal incidence. The Airy function is the
 * exact sum of the multiply reflected beams, and R(λ) of one lossless film depends on λ only through
 * cos δ (δ = 4πnd/λ), so its extrema are exactly at δ = mπ.
 *
 * References: M. Born & E. Wolf, Principles of Optics, 7th ed. (Cambridge University Press, 1999),
 * §7.6.1: Airy formulae, coefficient of finesse F = 4ρ/(1 − ρ)², half-intensity width 4 asin(1/√F),
 * finesse π√F/2. E. Hecht, Optics, 5th ed. (Pearson, 2017), §9.4.1 (thin-film fringes, phase change
 * on reflection) and §9.6 (Fabry-Perot).
 */

import { c } from "../constants";

/**
 * Coefficient of finesse F = 4ρ/(1 − ρ)², ρ = √(R₁R₂), of a cavity between two mirrors (or film
 * faces) of reflectance R₁ and R₂: T ∝ 1/(1 + F sin²(δ/2)). NaN unless 0 ≤ R₁, R₂ < 1.
 */
export function coefficientOfFinesse(R1: number, R2 = R1): number {
  if (!(R1 >= 0 && R1 < 1 && R2 >= 0 && R2 < 1)) return NaN;
  const rho = Math.sqrt(R1 * R2);
  return (4 * rho) / (1 - rho) ** 2;
}

/** Reflecting finesse ℱ = π√F/2: free spectral range over peak width when F ≫ 1. NaN unless F ≥ 0. */
export function reflectingFinesse(F: number): number {
  return F >= 0 ? (Math.PI * Math.sqrt(F)) / 2 : NaN;
}

/**
 * Full width at half maximum of an Airy peak 1/(1 + F sin²(δ/2)) in round-trip phase δ:
 * 4 asin(1/√F), ≈ 2π/ℱ when F ≫ 1. NaN for F < 1, where the minimum 1/(1 + F) is above ½.
 */
export function airyPeakWidth(F: number): number {
  return F >= 1 ? 4 * Math.asin(1 / Math.sqrt(F)) : NaN;
}

export interface AiryPeak {
  /** Interference order m ≥ 1. */
  order: number;
  /** Peak wavelength 2nd/m, m. */
  wavelength: number;
  /** Free spectral range at the peak, λ_m²/(2nd) = λ_m/m (first order in 1/m), m. */
  fsr: number;
  /** Exact half-intensity width in wavelength, λ(2πm − w/2) − λ(2πm + w/2), w = airyPeakWidth(F); NaN for F < 1. */
  fwhm: number;
}

/**
 * Transmission peak of an ideal etalon (normal incidence, no mirror phase, round-trip phase δ = 4πnd/λ)
 * nearest a wavelength: order m = round(2nd/λ), at least 1. opticalThickness = nd and wavelength in m.
 * The half-maximum points are at δ = 2πm ± w/2, i.e. λ = 4πnd/(2πm ∓ w/2) (Born & Wolf §7.6.1).
 * NaN fields unless nd > 0, λ > 0 and F ≥ 0.
 */
export function airyPeakNear(opticalThickness: number, wavelength: number, F: number): AiryPeak {
  if (!(opticalThickness > 0 && wavelength > 0 && F >= 0)) return { order: NaN, wavelength: NaN, fsr: NaN, fwhm: NaN };
  const order = Math.max(1, Math.round((2 * opticalThickness) / wavelength));
  const peak = (2 * opticalThickness) / order;
  const halfWidth = airyPeakWidth(F) / 2;
  const at = (delta: number) => (4 * Math.PI * opticalThickness) / delta;
  const centre = 2 * Math.PI * order;
  // The lower half-maximum point needs δ > 0: a peak wider than its own order has no lower edge.
  const fwhm = halfWidth < centre ? at(centre - halfWidth) - at(centre + halfWidth) : NaN;
  return { order, wavelength: peak, fsr: peak / order, fwhm };
}

/**
 * Wavelengths, nm, to plot the Airy transmission around `peak` (airyPeakNear) of a cavity of optical thickness nd (m):
 * the peak ± 1.2 FSR, uniform with step ≤ FWHM/10 (500–2000 points). When that cap is too coarse (high finesse), each
 * peak λ_m = 2nd/m in the window adds 161 points at λ_m + w sinh(s)/2, |s| ≤ asinh 80: 0.03 FWHM apart at the top,
 * widening to ≈ 2.5 FWHM at ±40 FWHM, where the uniform grid takes over. The window's lower edge λ_m(1 − 1.2/m) holds
 * orders up to m/(1 − 1.2/m) ≤ m + 3; at m = 1 it is clamped to 1 nm, and only orders up to m + 4 are refined there
 * (refining every order down to 1 nm took ~50 M points for a 100 µm cavity, freezing the page). Empty if not finite.
 */
export function airyPlotWavelengths(opticalThickness: number, peak: AiryPeak, F: number): number[] {
  const centre_nm = peak.wavelength * 1e9;
  const fsr_nm = peak.fsr * 1e9;
  const fwhm_nm = peak.fwhm * 1e9;
  const lo = Math.max(1, centre_nm - 1.2 * fsr_nm);
  const hi = centre_nm + 1.2 * fsr_nm;
  if (!(Number.isFinite(F) && Number.isFinite(lo) && Number.isFinite(hi) && hi > lo)) return [];
  const wanted = Number.isFinite(fwhm_nm) && fwhm_nm > 0 ? Math.ceil((hi - lo) / (fwhm_nm / 10)) + 1 : 500;
  const count = Math.min(2000, Math.max(500, wanted));
  const grid: number[] = [];
  for (let i = 0; i < count; i++) grid.push(lo + ((hi - lo) * i) / (count - 1));
  if (wanted > count) {
    const twoNd_nm = 2 * opticalThickness * 1e9;
    const sMax = Math.asinh(80);
    const mMax = Math.min(Math.floor(twoNd_nm / lo), peak.order + 4);
    for (let m = Math.ceil(twoNd_nm / hi); m <= mMax; m++) {
      const peak_nm = twoNd_nm / m;
      const w = fwhm_nm * (peak_nm / centre_nm) ** 2; // FWHM ∝ λ² at fixed finesse
      for (let j = -80; j <= 80; j++) {
        const wl = peak_nm + (w * Math.sinh((sMax * j) / 80)) / 2;
        if (wl > lo && wl < hi) grid.push(wl);
      }
    }
    grid.sort((p, q) => p - q);
  }
  return grid;
}

/**
 * Spacing (m) between adjacent bright fringes along an air-wedge-like film of index n and small wedge
 * angle α (rad): the thickness step λ/(2n) per fringe over a slope tan α, Δx = λ/(2 n tan α)
 * (Hecht, Optics, 5th ed., §9.4). NaN unless λ, n > 0 and 0 < α < π/2 (no fringes on a flat film).
 */
export function wedgeFringeSpacing(wavelength: number, n: number, alpha: number): number {
  if (!(wavelength > 0 && n > 0 && alpha > 0 && alpha < Math.PI / 2)) return NaN;
  return wavelength / (2 * n * Math.tan(alpha));
}

/**
 * Net phase difference, beyond the path 2nd, between the beams reflected at the two faces of a film
 * at normal incidence. A reflection off a higher index adds π, so the result is 0 or π.
 * NaN if the film index equals a neighbour's (that face doesn't reflect) or an index isn't > 0.
 */
export function netReflectionPhase(nIncident: number, nFilm: number, nSubstrate: number): number {
  if (!(nIncident > 0 && nFilm > 0 && nSubstrate > 0) || nFilm === nIncident || nFilm === nSubstrate) return NaN;
  const shifts = (nFilm > nIncident ? 1 : 0) + (nSubstrate > nFilm ? 1 : 0);
  return shifts === 1 ? Math.PI : 0;
}

/**
 * Longest vacuum wavelengths (m) of constructive and destructive interference in reflection from a
 * lossless film of thickness d (m) at normal incidence. With net phase 0, maxima are at 2nd = mλ and
 * minima at 2nd = (m + ½)λ; a net phase π swaps them. These are the exact extrema of R(λ).
 * NaN when the net phase is undefined or d ≤ 0.
 */
export function firstReflectionExtrema(
  nIncident: number,
  nFilm: number,
  nSubstrate: number,
  thickness: number,
): { constructive: number; destructive: number } {
  const phase = netReflectionPhase(nIncident, nFilm, nSubstrate);
  if (Number.isNaN(phase) || !(thickness > 0)) return { constructive: NaN, destructive: NaN };
  const opd = 2 * nFilm * thickness;
  return phase === 0 ? { constructive: opd, destructive: 2 * opd } : { constructive: 2 * opd, destructive: opd };
}

/**
 * Face amplitude reflection coefficients at normal incidence (Fresnel, r = (n_a − n_b)/(n_a + n_b)), the Airy
 * coefficient of finesse of a film between media n₁ and n₂ and its finesse ℱ = FSR/FWHM = 2π / (4 asin(1/√F)).
 * The finesse is NaN for F < 1 (T never falls to half its peak); all NaN unless the indices are > 0.
 */
export function filmFaceSummary(n1: number, nFilm: number, n2: number): { r01: number; r12: number; F: number; finesse: number } {
  if (!(n1 > 0 && nFilm > 0 && n2 > 0)) return { r01: NaN, r12: NaN, F: NaN, finesse: NaN };
  const r01 = (n1 - nFilm) / (n1 + nFilm);
  const r12 = (nFilm - n2) / (nFilm + n2);
  const F = coefficientOfFinesse(r01 ** 2, r12 ** 2);
  return { r01, r12, F, finesse: (2 * Math.PI) / airyPeakWidth(F) };
}

export interface FabryPerotSummary {
  F: number;
  /** Reflecting finesse π√F/2. */
  finesse: number;
  peak: AiryPeak;
  /** Neighbouring peaks 2nd/(m + 1) and 2nd/(m − 1) (NaN for m = 1), m. */
  upper: number;
  lower: number;
  /** Exact frequency spacing c/(2nd), Hz. */
  fsrHz: number;
}

/**
 * The Fabry-Perot filter page's numbers: an etalon of cavity index n and spacing d (m) between mirrors of power
 * reflectance R, and the transmission peak nearest `wavelength` (m).
 */
export function fabryPerotSummary(nCavity: number, spacing: number, reflectance: number, wavelength: number): FabryPerotSummary {
  const F = coefficientOfFinesse(reflectance);
  const nd = nCavity * spacing;
  const peak = airyPeakNear(nd, wavelength, F);
  return {
    F,
    finesse: reflectingFinesse(F),
    peak,
    upper: (2 * nd) / (peak.order + 1),
    lower: peak.order - 1 >= 1 ? (2 * nd) / (peak.order - 1) : NaN,
    fsrHz: c / (2 * nd),
  };
}

/** Optical path difference 2nd (m) between the two face reflections of a film at normal incidence; NaN unless n and d are > 0. */
export function filmPathDifference(nFilm: number, thickness: number): number {
  return nFilm > 0 && thickness > 0 ? 2 * nFilm * thickness : NaN;
}
