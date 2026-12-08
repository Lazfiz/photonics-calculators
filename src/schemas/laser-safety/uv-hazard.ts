import { actinicUvWeight, laserUvExposureLimit, laserUvNote, uvExposureFraction, uvHazard, uvMaxIrradiance } from "../../physics/laser-safety/hazard-weighting";
import { defineSchema } from "../types";

const ICNIRP_2004_UV = "ICNIRP (2004). Guidelines on limits of exposure to ultraviolet radiation of wavelengths between 180 nm " +
  "and 400 nm (incoherent optical radiation). Health Phys. 87(2), 171–186, Table 1 (S(λ)) and the eye limits within 8 h " +
  "(30 J/m² effective, 10⁴ J/m² UVA)";

export default defineSchema({
  href: "/laser-safety/uv-hazard",
  inputs: [
    { key: "wavelength", label: "Wavelength", unit: "nm", toSI: 1e-9, siUnit: "m", default: 254, min: 180, max: 400 },
    { key: "spectralIrr", label: "Irradiance at the eye", unit: "W/cm²", toSI: 1e4, siUnit: "W/m²", default: 0.01, min: 0, max: 1e6 },
    { key: "exposure", label: "Exposure time", unit: "s", toSI: 1, siUnit: "s", default: 28800, min: 1, max: 28800 },
  ],
  outputs: [
    { key: "weight", label: "S(λ) weight", unit: "", toSI: 1, siUnit: "" },
    { key: "effectiveIrradiance", label: "Effective (S-weighted) irradiance", unit: "W/cm²", toSI: 1e4, siUnit: "W/m²" },
    { key: "maxExposure", label: "Longest exposure within both 8 h limits", unit: "s", toSI: 1, siUnit: "s" },
    { key: "hazardRatio", label: "Hazard ratio: exposure / limit (above 1 exceeds)", unit: "", toSI: 1, siUnit: "" },
    { key: "laserHazardRatio", label: "Hazard ratio for a laser: exposure / laser MPE (ICNIRP 2013 Table 5)", unit: "", toSI: 1, siUnit: "" },
  ],
  compute({ wavelength, spectralIrr, exposure }) {
    const h = uvHazard(wavelength, spectralIrr);
    const warnings: string[] = [];
    const reasons: Partial<Record<"maxExposure" | "laserHazardRatio", string>> = {};
    // A laser has its own, lower limit (bug hunt 2026-12).
    const laserH = laserUvExposureLimit(wavelength, exposure);
    if (Number.isFinite(laserH)) warnings.push(laserUvNote(laserH, uvMaxIrradiance(wavelength, exposure) * exposure));
    else {
      const visible = "At 400 nm the laser MPE is the retinal one (the MPE page).";
      warnings.push(visible);
      reasons.laserHazardRatio = visible;
    }
    if (h.tMax === Infinity) {
      const noLimit = "No UV exposure limit is reached at this irradiance and wavelength.";
      warnings.push(noLimit);
      reasons.maxExposure = noLimit;
    }
    return {
      values: {
        weight: actinicUvWeight(wavelength),
        effectiveIrradiance: h.E_eff,
        maxExposure: h.tMax === Infinity ? NaN : h.tMax,
        hazardRatio: uvExposureFraction(wavelength, spectralIrr, exposure),
        laserHazardRatio: (spectralIrr * exposure) / laserH,
      },
      warnings,
      reasons,
    };
  },
  checks: [
    {
      // 254 nm: S = 0.50 (Table 1 row 254). 0.01 W/cm² = 100 W/m²; E_eff = 50 W/m² = 5e-3 W/cm²; t = 30 J/m² / 50 W/m² = 0.6 s.
      source: ICNIRP_2004_UV,
      basis: "computed",
      inputs: { wavelength: 254, spectralIrr: 0.01 },
      // Over the default 8 h: 50 W/m² · 28 800 s / 30 J/m² = 48 000.
      // For a laser: 100 W/m² · 28 800 s / 30 J/m² (ICNIRP 2013 Table 5, 180–302 nm) = 96 000.
      expect: { weight: 0.5, effectiveIrradiance: 0.005, maxExposure: 0.6, hazardRatio: 48000, laserHazardRatio: 96000 },
      tolerance: 1e-9,
    },
    {
      // 365 nm: S = 1.1e-4. 100 W/m²: actinic 30/(100·1.1e-4) = 2727.27 s; UVA 1e4/100 = 100 s, which governs.
      source: ICNIRP_2004_UV,
      basis: "computed",
      inputs: { wavelength: 365, spectralIrr: 0.01, exposure: 60 },
      // For 60 s: UVA 100 W/m² · 60 s / 10⁴ J/m² = 0.6 (actinic 100·1.1e-4·60/30 = 0.022).
      // Laser: 100 · 60 / 10⁴ J/m² (315–400 nm from 10 s) = 0.6, the same.
      expect: { weight: 1.1e-4, maxExposure: 100, hazardRatio: 0.6, laserHazardRatio: 0.6 },
      tolerance: 1e-9,
    },
  ],
});
