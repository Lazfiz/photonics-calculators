/**
 * Electromagnetic SERS enhancement at a silver sphere, with the field from Mie theory (./mie-field.ts) and silver that
 * is damped by its surface. SI units: lengths in m, permittivities relative. Model tier: textbook.
 *
 * Silver: bulk permittivity of Yang et al. (2015) via ../materials/silver.ts. In a sphere of radius a the electrons also
 * scatter at the surface, and their collision rate grows from γ to γ + A v_F/a (U. Kreibig; eq. (33) in S. Raza,
 * S. I. Bozhevolnyi, M. Wubs, N. A. Mortensen, J. Phys.: Condens. Matter 27, 183204 (2015), arXiv:1412.0942, who find A
 * close to 1 in most experiments and give v_F = 1.39×10⁶ m/s for silver in Table I). Only the Drude part of the
 * permittivity changes: Δε = ω_p²/(ω² + iωγ) − ω_p²/(ω² + iω(γ + v_F/a)), with the ω_p and γ that continue the table.
 *
 * Enhancement: the |E|⁴ approximation multiplies the local intensities at the laser and at the Raman (Stokes) wavelength
 * (E. C. Le Ru, P. G. Etchegoin, Chem. Phys. Lett. 423, 63 (2006), doi:10.1016/j.cplett.2006.03.042). On a sphere around
 * the particle each intensity is P cos²φ + Q sin²φ, so at a given θ the mean over φ is
 * (3 P_L P_R + 3 Q_L Q_R + P_L Q_R + Q_L P_R)/8, and the maximum over φ is at an end or at the vertex of a parabola in
 * cos²φ. E. C. Le Ru et al., J. Phys. Chem. C 111, 13794 (2007), doi:10.1021/jp0687908, compare these definitions.
 * Not included: chemical enhancement, gaps between particles (hot spots) and other shapes.
 */
import { hbar, hc_eV_nm, q } from "../constants";
import { complex, type Complex } from "../complex";
import { SILVER_DRUDE_TAIL, silverIndex } from "../materials/silver";
import { sphereField, type SphereField } from "./mie-field";

const positive = (x: number) => Number.isFinite(x) && x > 0;

/** Fermi velocity of silver (m/s), Raza et al. 2015, Table I. */
export const SILVER_FERMI_VELOCITY = 1.39e6;

/** Permittivity of bulk silver, (n + iκ)² (Yang et al. 2015); NaN below 0.27 µm. */
export function silverPermittivity(wavelength: number): Complex {
  const { n, k } = silverIndex(wavelength);
  return complex(n * n - k * k, 2 * n * k);
}

/** Permittivity of silver in a sphere of the given radius: bulk plus the damping at its surface (see the header). */
export function silverSpherePermittivity(wavelength: number, radius: number): Complex {
  const bulk = silverPermittivity(wavelength);
  if (!positive(radius)) return complex(NaN, NaN);
  const E = hc_eV_nm / (wavelength * 1e9);
  const { plasma, gamma } = SILVER_DRUDE_TAIL;
  const drude = (g: number) => { const d = E * E + g * g; return { re: (plasma * plasma) / d, im: (plasma * plasma * g) / (E * d) }; };
  const inBulk = drude(gamma), inSphere = drude(gamma + (hbar * SILVER_FERMI_VELOCITY) / (q * radius));
  return complex(bulk.re + inBulk.re - inSphere.re, bulk.im - inBulk.im + inSphere.im);
}

/** Field at a distance from the surface of a silver sphere; null for invalid inputs. */
export function silverSphereField(wavelength: number, epsMedium: number, radius: number, distance: number): SphereField | null {
  return sphereField(silverSpherePermittivity(wavelength, radius), epsMedium, radius, wavelength, distance);
}

/**
 * |E/E₀|² where the incident field points straight away from the surface (pole) and on the sides, at right angles to
 * both the field and the beam (equator).
 */
export function poleAndEquator(field: SphereField | null): { pole: number; equator: number } {
  if (!field) return { pole: NaN, equator: NaN };
  const { P, Q } = field.at(0);
  return { pole: P, equator: Q };
}

const INTERVALS = 90; // 2° steps in θ, for Simpson's rule and the search for the maximum

/**
 * |E|⁴ SERS enhancement factor: at the pole, its maximum over the surface (with the angle in rad between that point
 * and the axis of the incident field) and its average over the surface; see the header.
 */
export function sersEnhancement(laser: SphereField | null, raman: SphereField | null): { pole: number; max: number; maxAngle: number; average: number } {
  if (!laser || !raman) return { pole: NaN, max: NaN, maxAngle: NaN, average: NaN };
  // EF(w) = (Q_L + dL w)(Q_R + dR w), w = cos²φ in [0, 1]
  const largest = (theta: number) => {
    const L = laser.at(Math.cos(theta)), R = raman.at(Math.cos(theta));
    const dL = L.P - L.Q, dR = R.P - R.Q;
    let w = 1, value = L.P * R.P;
    if (L.Q * R.Q > value) { w = 0; value = L.Q * R.Q; }
    if (dL * dR < 0) {
      const v = -(dL * R.Q + dR * L.Q) / (2 * dL * dR);
      const at = (L.Q + dL * v) * (R.Q + dR * v);
      if (v > 0 && v < 1 && at > value) { w = v; value = at; }
    }
    return { theta, w, value, mean: (3 * L.P * R.P + 3 * L.Q * R.Q + L.P * R.Q + L.Q * R.P) / 8 };
  };
  const step = Math.PI / INTERVALS;
  let sum = 0;
  let best = largest(Math.PI / 2);
  const pole = laser.at(0).P * raman.at(0).P;
  for (let i = 0; i <= INTERVALS; i++) {
    const here = largest(i * step);
    sum += (i === 0 || i === INTERVALS ? 1 : i % 2 ? 4 : 2) * here.mean * Math.sin(here.theta);
    if (here.value > best.value * (1 + 1e-9)) best = here;
  }
  // Refine between the grid points by halving the step around the best angle.
  for (let h = step / 2; h > 1e-4; h /= 2) {
    for (const theta of [best.theta - h, best.theta + h]) {
      if (theta < 0 || theta > Math.PI) continue;
      const here = largest(theta);
      if (here.value > best.value * (1 + 1e-9)) best = here;
    }
  }
  return {
    pole,
    max: best.value,
    maxAngle: Math.acos(Math.min(1, Math.sin(best.theta) * Math.sqrt(best.w))),
    average: (sum * step) / 6,
  };
}

/**
 * Wavelength (m) at which the dipole of a silver sphere takes most out of a beam, the peak of Re a₁/x² that a
 * spectrometer shows, scanned in 0.5 nm steps. The field at the surface peaks at a somewhat longer wavelength.
 */
export function silverSphereResonance(epsMedium: number, radius: number, lo = 300e-9, hi = 2500e-9): number {
  if (!positive(epsMedium) || !positive(radius) || !positive(lo) || !(hi > lo)) return NaN;
  const steps = Math.min(20000, Math.ceil((hi - lo) / 0.5e-9));
  let best = NaN;
  let bestValue = -Infinity;
  for (let i = 0; i <= steps; i++) {
    const lambda = lo + ((hi - lo) * i) / steps;
    const field = silverSphereField(lambda, epsMedium, radius, 0);
    const value = field ? field.x * field.dipole.im : NaN; // Re a₁/x² = (2/3) x Im[(3i/2) a₁/x³]
    if (value > bestValue) {
      bestValue = value;
      best = lambda;
    }
  }
  return best;
}
