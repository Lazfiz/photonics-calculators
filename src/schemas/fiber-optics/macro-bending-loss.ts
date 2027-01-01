import { bendLossGap } from "../../physics/fiber-optics/bent-fiber-mode";
import { LP11_CUTOFF_V, MFD_FIT_V_RANGE, MIN_V, elastoOpticBendRadius } from "../../physics/fiber-optics/macro-bending-loss";
import { macroBendSummary } from "../../physics/fiber-optics/macro-bending-loss-summary";
import { defineSchema } from "../types";

const SCHERMER_2007 = "Schermer R. T., Cole J. H. (2007). Improved bend loss formula verified for optical fiber by simulation and experiment. " +
  "IEEE J. Quantum Electron. 43, 899–909, doi:10.1109/JQE.2007.903364; equivalent straight fibre n′ = n(1 + x/R_eff) (eqs. 3 and 4); " +
  "Fig. 10, beam propagation for a core radius of 4 µm, NA 0.1, n₂ = 1.52 at 1064 nm: 192 dB/m at R_eff = 9.31 mm, read from the plot.";
const MARCUSE_1977 = "Marcuse D. (1977). Loss analysis of single-mode fiber splices. Bell Syst. Tech. J. 56, 703–718, " +
  "doi:10.1002/j.1538-7305.1977.tb00534.x; Gaussian fit w/a = 0.65 + 1.619 V^(−3/2) + 2.879 V^(−6), V = 2π a NA/λ; " +
  "LP11 cutoff at V = 2.405 (first zero of J₀).";

const NO_RESULT = `The model needs V ≥ ${MIN_V} and NA < n₁; outside that there is no result.`;
const NO_NA = "NA must be below n₁; otherwise the fibre is not a guide.";
const NO_EO = "The elasto-optic correction R/(1 − p_e) is undefined at this core index (p_e ≥ 1): untick it.";

export default defineSchema({
  href: "/fiber-optics/macro-bending-loss",
  inputs: [
    { key: "bendRadius", label: "Bend radius", unit: "mm", toSI: 1e-3, siUnit: "m", default: 15, min: 1, max: 1000 },
    { key: "wavelength", label: "Wavelength", unit: "nm", toSI: 1e-9, siUnit: "m", default: 1550, min: 200, max: 5000 },
    { key: "coreRadius", label: "Core radius", unit: "µm", toSI: 1e-6, siUnit: "m", default: 4.1, min: 0.5, max: 100 },
    { key: "coreNA", label: "Core numerical aperture", unit: "", toSI: 1, siUnit: "", default: 0.1246, min: 0.01, max: 0.5 },
    { key: "coreIndex", label: "Core index n₁", unit: "", toSI: 1, siUnit: "", default: 1.4494, min: 1, max: 4 },
    { key: "numBends", label: "Number of turns", unit: "turns", toSI: 1, siUnit: "turns", default: 1, min: 1, max: 10000 },
    { key: "elastoOptic", label: "Elasto-optic correction (1 = on, 0 = off)", unit: "", toSI: 1, siUnit: "", default: 1, min: 0, max: 1 },
  ],
  outputs: [
    { key: "perTurn", label: "Loss per turn", unit: "dB", toSI: 1, siUnit: "dB" },
    { key: "dBPerMetre", label: "Loss per metre of bent fibre", unit: "dB/m", toSI: 1, siUnit: "dB/m" },
    { key: "total", label: "Total loss of all turns", unit: "dB", toSI: 1, siUnit: "dB" },
    { key: "V", label: "V-number", unit: "", toSI: 1, siUnit: "" },
    { key: "cutoff", label: "LP11 cutoff wavelength", unit: "nm", toSI: 1e-9, siUnit: "m" },
    { key: "mfd", label: "Mode-field diameter (Marcuse fit)", unit: "µm", toSI: 1e-6, siUnit: "m" },
    { key: "n2", label: "Cladding index n₂", unit: "", toSI: 1, siUnit: "" },
  ],
  validate({ elastoOptic }) {
    return elastoOptic === 0 || elastoOptic === 1 ? undefined : "elastoOptic is a switch: use 1 (on) or 0 (off).";
  },
  compute({ bendRadius, wavelength, coreRadius, coreNA, coreIndex, numBends, elastoOptic }) {
    const eo = elastoOptic === 1;
    const s = macroBendSummary({ a: coreRadius, n1: coreIndex, NA: coreNA }, wavelength, bendRadius, numBends, eo);
    const warnings: string[] = [];
    const gap = bendLossGap({ a: coreRadius, n1: coreIndex, NA: coreNA }, wavelength);
    const eoUndefined = eo && !(elastoOpticBendRadius(1, coreIndex) > 0);
    if (eoUndefined) warnings.push(NO_EO);
    else if (!Number.isFinite(s.perTurn)) warnings.push(gap);
    else if (s.V > LP11_CUTOFF_V) {
      warnings.push(`V = ${s.V.toFixed(2)} > 2.405: the fibre is not single-mode at this wavelength. The loss shown is for LP01 only.`);
    }
    const lossReason = eoUndefined ? NO_EO : gap;
    const mfdFinite = Number.isFinite(s.mfd);
    if (mfdFinite && (s.V < MFD_FIT_V_RANGE[0] || s.V > MFD_FIT_V_RANGE[1])) {
      warnings.push(`V = ${s.V.toFixed(2)} is outside ${MFD_FIT_V_RANGE[0]}–${MFD_FIT_V_RANGE[1]}: the mode-field diameter is an extrapolation of Marcuse's fit.`);
    }
    return {
      values: { perTurn: s.perTurn, dBPerMetre: s.dBPerMetre, total: s.total, V: s.V, cutoff: s.cutoff, mfd: s.mfd, n2: s.n2 },
      warnings,
      reasons: { perTurn: lossReason, dBPerMetre: lossReason, total: lossReason, V: NO_NA, cutoff: NO_NA, mfd: NO_RESULT, n2: NO_NA },
    };
  },
  checks: [
    {
      // Schermer & Cole Fig. 10: n₁ = √(1.52² + 0.1²) = 1.523286, R is the effective radius (no elasto-optic factor).
      source: SCHERMER_2007,
      basis: "printed",
      inputs: { elastoOptic: 0, bendRadius: 9.31, wavelength: 1064, coreRadius: 4, coreNA: 0.1, coreIndex: 1.523286 },
      expect: { dBPerMetre: 192 },
      tolerance: 0.1,
    },
    {
      // V = 2π · 4.1e-6 · 0.1246/1.55e-6 = 2.0708568; λc = 2π a NA/2.4048256 = 1334.7446 nm;
      // w/a = 0.65 + 1.619/V^1.5 + 2.879/V^6 → MFD = 2 · 4.1 · w/a = 10.084209 µm.
      source: MARCUSE_1977,
      basis: "computed",
      inputs: {},
      expect: { V: 2.070856803887589, cutoff: 1334.7446494627735, mfd: 10.084209113123363 },
      tolerance: 1e-8,
    },
  ],
});
