/**
 * Pure helpers for the home-page chip hero: the power split of its Mach-Zehnder splitter and the beam colour.
 *
 * Model tier: Exact for the ideal lossless 50/50 Mach-Zehnder of `machZehnderBeams` (two-beam interference,
 * I = I₁ + I₂ ± 2√(I₁I₂)cos φ, Born & Wolf ch. 7). The interferometer is quadrature-biased, φ = π/2 − Δφ, so the
 * outputs are P± = ½(1 ± sin Δφ) for a phase shift Δφ in one arm. Each output is tapped 50/50 into the middle
 * imaging bus, which therefore always carries half of the input power. The colours are illustrative only.
 */
import { machZehnderBeams, twoBeamIntensity } from "../physics/spectroscopy/two-beam";

export interface HeroPowerSplit {
  /** Upper branch: half of the output with the + cross term. */
  spectral: number;
  /** Middle bus: half of each output. */
  imaging: number;
  /** Lower branch: half of the output with the − cross term. */
  interference: number;
}

/** Fractions of the input power in the three branches for a phase shift Δφ (rad). NaN for a non-finite Δφ. */
export function heroPowerSplit(dPhiRad: number): HeroPowerSplit {
  if (!Number.isFinite(dPhiRad)) return { spectral: NaN, imaging: NaN, interference: NaN };
  const { A, B } = machZehnderBeams(0.5, 0.5);
  const phi = Math.PI / 2 - dPhiRad;
  const upper = twoBeamIntensity(A, phi);
  const lower = twoBeamIntensity(B, phi + Math.PI);
  return { spectral: upper / 2, imaging: (upper + lower) / 2, interference: lower / 2 };
}

export interface HeroBeamTheme {
  core: string;
  glow: string;
  deep: string;
  /** "λ nm · band", stating the actual wavelength. */
  name: string;
}

/** Name of the spectral band containing the wavelength (nm). */
export function wavelengthBand(nm: number): string {
  if (nm < 450) return "violet";
  if (nm < 495) return "blue";
  if (nm < 520) return "cyan";
  if (nm < 565) return "green";
  if (nm < 590) return "yellow";
  if (nm < 625) return "orange";
  if (nm < 700) return "red";
  if (nm < 1260) return "near-IR";
  if (nm < 1530) return "O/E/S-band";
  if (nm <= 1565) return "C-band";
  return "L-band";
}

/** Approximate sRGB of a visible wavelength (380–780 nm), as [r, g, b] in 0–255. Illustrative, not colorimetric. */
function visibleRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm <= 780) {
    r = 1;
  }
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1;
  const c = (v: number) => Math.round(255 * Math.pow(Math.max(0, v * f), 0.8));
  return [c(r), c(g), c(b)];
}

const hex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/**
 * Display colours of the beam for a vacuum wavelength in nm, plus a label with the true wavelength and band. Visible
 * light (≤ 700 nm) takes its own colour; beyond that the beam is invisible and is drawn as the instrument's phosphor
 * trace, as an IR viewer or a detector display would show it.
 */
export function wavelengthToColor(nm: number): HeroBeamTheme {
  const name = `${nm} nm · ${wavelengthBand(nm)}`;
  if (!(nm <= 700)) return { core: "#effff3", glow: "#7dff9b", deep: "#1f8a45", name };
  const rgb = visibleRgb(nm);
  return {
    core: hex(rgb.map((v) => v + (255 - v) * 0.78)),
    glow: hex(rgb),
    deep: hex(rgb.map((v) => v * 0.45)),
    name,
  };
}
