import type { Complex } from "../../physics/complex";
import { inTabulatedRange, lorentzDrudePermittivity, RAKIC_LD, type RakicMetal } from "../../physics/materials/lorentz-drude";
import { fieldDepth, FILL_RANGE, freeElectronPermittivity, wireGridResponse } from "../../physics/polarization/wire-grid";
import { defineSchema } from "../types";

const CHECKED = "Field solved in full for rectangular strips and compared with an independent coupled-wave program of the kind described by " +
  "Moharam M. G., Gaylord T. K., Grann E. B., Pommet D. A. (1995). Stable implementation of the rigorous coupled-wave analysis for " +
  "surface-relief gratings. J. Opt. Soc. Am. A 12(5), 1068–1076. https://doi.org/10.1364/JOSAA.12.001068";

/** Permittivity of the chosen metal at λ (m); for `conductivity` from the DC conductivity (S/m) and the plasma energy (eV). */
export function gridMetalPermittivity(metal: string, lambda: number, conductivity: number, plasmaEnergy: number): Complex {
  return metal === "conductivity"
    ? freeElectronPermittivity(conductivity, plasmaEnergy, lambda)
    : lorentzDrudePermittivity(RAKIC_LD[metal as RakicMetal], lambda);
}

const ORDERS = "p·n ≥ λ: part of the light leaves into the substrate at an angle. T and R are the straight beams only, and the absorption can't be told apart from the rest.";

export default defineSchema({
  href: "/polarization/wire-grid",
  inputs: [
    { key: "wavelength", label: "Wavelength", unit: "µm", toSI: 1e-6, siUnit: "m", default: 10.6, min: 0.2, max: 3000 },
    { key: "wireSpacing", label: "Period p", unit: "µm", toSI: 1e-6, siUnit: "m", default: 0.83, min: 0.01, max: 1000 },
    { key: "stripWidth", label: "Strip width w", unit: "µm", toSI: 1e-6, siUnit: "m", default: 0.415, min: 0.001, max: 1000 },
    { key: "stripThickness", label: "Strip height h", unit: "µm", toSI: 1e-6, siUnit: "m", default: 0.1, min: 0.001, max: 100 },
    { key: "substrateIndex", label: "Refractive index of the substrate (1: free-standing)", unit: "", toSI: 1, siUnit: "", default: 1, min: 1, max: 4.5 },
    { key: "wireConductivity", label: "DC conductivity (own metal)", unit: "S/m", toSI: 1, siUnit: "S/m", default: 3.77e7, min: 1e4, max: 1e9 },
    { key: "plasmaEnergy", label: "Plasma energy (own metal)", unit: "eV", toSI: 1, siUnit: "eV", default: 10.83, min: 0.1, max: 30 },
  ],
  choices: [
    {
      key: "metal",
      label: "Metal",
      options: [
        { value: "Al", label: "Aluminium" },
        { value: "Au", label: "Gold" },
        { value: "Ag", label: "Silver" },
        { value: "Cu", label: "Copper" },
        { value: "conductivity", label: "Own metal, from its conductivity" },
      ],
      default: "Al",
    },
  ],
  outputs: [
    { key: "tPerp", label: "T (E ⟂ strips, passed)", unit: "", toSI: 1, siUnit: "" },
    { key: "rPerp", label: "R (E ⟂ strips)", unit: "", toSI: 1, siUnit: "" },
    { key: "aPerp", label: "A (E ⟂ strips, absorbed)", unit: "", toSI: 1, siUnit: "" },
    { key: "tPar", label: "T (E ∥ strips, blocked)", unit: "", toSI: 1, siUnit: "" },
    { key: "rPar", label: "R (E ∥ strips)", unit: "", toSI: 1, siUnit: "" },
    { key: "aPar", label: "A (E ∥ strips, absorbed)", unit: "", toSI: 1, siUnit: "" },
    { key: "extinctionDb", label: "Extinction ratio 10 log₁₀(T⟂/T∥)", unit: "dB", toSI: 1, siUnit: "dB" },
    { key: "periodRatio", label: "p/λ", unit: "", toSI: 1, siUnit: "" },
    { key: "skinDepth", label: "Field depth in the metal (1/e)", unit: "nm", toSI: 1e-9, siUnit: "m" },
  ],
  validate({ wireSpacing, stripWidth }) {
    const fill = (stripWidth as number) / (wireSpacing as number);
    if (!(fill < 1)) return "The strip width must be smaller than the period.";
    return fill > FILL_RANGE[0] - 1e-9 && fill < FILL_RANGE[1] + 1e-9 ? undefined : "The strips must fill between 1 % and 99 % of the period.";
  },
  compute({ wavelength, wireSpacing, stripWidth, stripThickness, substrateIndex, wireConductivity, plasmaEnergy, metal }) {
    const grid = { period: wireSpacing, width: stripWidth, thickness: stripThickness, substrateIndex };
    const permittivity = gridMetalPermittivity(metal, wavelength, wireConductivity, plasmaEnergy);
    const g = wireGridResponse(grid, wavelength, permittivity);
    const warnings: string[] = [];
    const reasons: Partial<Record<"tPerp" | "rPerp" | "aPerp" | "tPar" | "rPar" | "aPar" | "extinctionDb", string>> = {};
    const split = wireSpacing * substrateIndex >= wavelength;
    if (wireSpacing >= wavelength) {
      const diffraction = "p ≥ λ: the grating sends light out at other angles and no longer works as a polarizer (no result).";
      warnings.push(diffraction);
      for (const k of ["tPerp", "rPerp", "aPerp", "tPar", "rPar", "aPar", "extinctionDb"] as const) reasons[k] = diffraction;
    } else {
      if (split) {
        warnings.push(ORDERS);
        reasons.aPerp = reasons.aPar = ORDERS;
      }
      if (!Number.isFinite(g.extinction)) reasons.extinctionDb = "The light that gets through with E along the strips is too little to put in a number.";
    }
    if (metal !== "conductivity" && !inTabulatedRange(metal as RakicMetal, wavelength)) {
      const [lo, hi] = RAKIC_LD[metal as RakicMetal].tabulated;
      warnings.push(`The data for this metal cover ${(lo * 1e6).toFixed(2)} to ${(hi * 1e6).toFixed(1)} µm; outside, they are extrapolated.`);
    }
    return {
      values: {
        tPerp: g.perpendicular.T,
        rPerp: g.perpendicular.R,
        aPerp: split ? NaN : g.perpendicular.A,
        tPar: g.parallel.T,
        rPar: g.parallel.R,
        aPar: split ? NaN : g.parallel.A,
        extinctionDb: g.extinction > 0 && Number.isFinite(g.extinction) ? 10 * Math.log10(g.extinction) : NaN,
        periodRatio: g.periodRatio,
        skinDepth: fieldDepth(permittivity, wavelength),
      },
      warnings,
      reasons,
    };
  },
  checks: [
    {
      // Defaults: aluminium strips 0.415 µm wide and 0.1 µm high every 0.83 µm at 10.6 µm, free-standing. 401 plane waves.
      source: CHECKED,
      basis: "computed",
      inputs: {},
      expect: { tPerp: 0.98722, rPerp: 0.0096909, tPar: 0.0013111, rPar: 0.98148 },
      tolerance: 2e-3,
    },
    {
      // Copper on silica, n = 1.444, at 1.55 µm. 401 plane waves.
      source: CHECKED,
      basis: "computed",
      inputs: { metal: "Cu", substrateIndex: 1.444, wavelength: 1.55, wireSpacing: 0.3, stripWidth: 0.12, stripThickness: 0.2 },
      expect: { tPerp: 0.92148, rPerp: 0.069154, tPar: 0.0019685, rPar: 0.97379 },
      tolerance: 2e-3,
    },
    {
      // Gold for 1 THz from its conductivity, free-standing. 401 plane waves.
      source: CHECKED,
      basis: "computed",
      inputs: { metal: "conductivity", wireConductivity: 4.1e7, plasmaEnergy: 7.87, wavelength: 299.8, wireSpacing: 20, stripWidth: 10, stripThickness: 0.5 },
      expect: { tPerp: 0.99601, rPerp: 0.0031927, tPar: 0.0015076, rPar: 0.99345 },
      tolerance: 4e-3,
    },
  ],
});
