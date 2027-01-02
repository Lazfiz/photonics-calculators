import { aseWarning, noThresholdReason, thinDiskLaser } from "../../physics/wave-optics/quasi-three-level";
import { pumpWavelengthWarning } from "../../physics/wave-optics/pump-wavelength";
import { defineSchema } from "../types";

const SOURCE =
  "Fan T. Y., Byer R. L. (1987). Modeling and CW operation of a quasi-three-level 946 nm Nd:YAG laser. IEEE J. Quantum Electron. " +
  "23, 605–612, doi:10.1109/JQE.1987.1073371 (reabsorption threshold); Taira T., Tulloch W. M., Byer R. L. (1997). Modeling of " +
  "quasi-three-level lasers and operation of cw Yb:YAG lasers. Appl. Opt. 36, 1867–1874, doi:10.1364/AO.36.001867 (m d N(βσ_e − (1 − β)σ_a) = δ, " +
  "P_th = F h c N d β A/(λ_p τ η_abs), slope η_abs (λ_p/λ) T/δ); Giesen A. et al. (1994). Scalable concept for " +
  "diode-pumped high-power solid-state lasers. Appl. Phys. B 58, 365–372, doi:10.1007/BF01081875 (thin-disk geometry, ΔT = η_h I_abs d/(2κ)); " +
  "Jo H. et al. (2026). Residual pump diagnostics of lasing-state absorption in multipass pumped Yb:YAG thin-disk lasers. arXiv:2606.21798 " +
  "(pump passes with mirror loss, Eq. 6; amplified spontaneous emission F, Eq. 9; pump mirrors 99.9 %, Table B1); " +
  "Deppe B. et al. (2015). High-intracavity-power thin-disk laser for the alignment of molecules. arXiv:1508.03489 (slope with the " +
  "overlap of pump and laser beam, Eq. 2)";

export default defineSchema({
  href: "/wave-optics/thin-disk-laser",
  inputs: [
    { key: "diskThickness", label: "Disk thickness d", unit: "µm", toSI: 1e-6, siUnit: "m", default: 200, min: 10, max: 5000 },
    { key: "diskDiameter", label: "Disk diameter", unit: "mm", toSI: 1e-3, siUnit: "m", default: 10, min: 0.1, max: 1000 },
    { key: "pumpSpotDiameter", label: "Pump spot diameter (top hat)", unit: "mm", toSI: 1e-3, siUnit: "m", default: 3, min: 0.01, max: 1000 },
    { key: "Yb_concentration", label: "Yb doping (at.% of the Y sites)", unit: "at.%", toSI: 0.01, siUnit: "", default: 10, min: 0.01, max: 100 },
    { key: "numPasses", label: "Pump passes through the disk M (rounded to an integer)", unit: "", toSI: 1, siUnit: "", default: 16, min: 1, max: 100 },
    { key: "pumpReflectivity", label: "Reflectance of the pump mirrors per pass", unit: "", toSI: 1, siUnit: "", default: 0.999, min: 0.5, max: 1 },
    { key: "leftoverPump", label: "Pump left over while lasing, measured (0 = calculate it from the cross-sections)", unit: "%", toSI: 0.01, siUnit: "", default: 0, min: 0, max: 99 },
    { key: "laserPasses", label: "Laser passes per round trip m (rounded to an integer)", unit: "", toSI: 1, siUnit: "", default: 2, min: 1, max: 100 },
    { key: "pump", label: "Incident pump power", unit: "W", toSI: 1, siUnit: "W", default: 200, min: 0, max: 1e6 },
    { key: "R_oc", label: "Output coupler reflectance", unit: "", toSI: 1, siUnit: "", default: 0.97, min: 0.01, max: 0.9999 },
    { key: "loss", label: "Other loss per round trip", unit: "%", toSI: 0.01, siUnit: "", default: 1, min: 0, max: 50 },
    { key: "overlap", label: "Share of the pump light the laser beam collects (100 = all of it)", unit: "%", toSI: 0.01, siUnit: "", default: 80, min: 1, max: 100 },
    { key: "wavelength", label: "Laser wavelength λ", unit: "nm", toSI: 1e-9, siUnit: "m", default: 1030, min: 300, max: 5000 },
    { key: "pumpWavelength", label: "Pump wavelength λ_p", unit: "nm", toSI: 1e-9, siUnit: "m", default: 940, min: 200, max: 5000 },
    { key: "sigmaE", label: "Emission cross-section σ_e at λ", unit: "1e-20 cm²", toSI: 1e-24, siUnit: "m²", default: 2.4, min: 1e-4, max: 1e4 },
    { key: "sigmaA", label: "Absorption cross-section σ_a at λ", unit: "1e-20 cm²", toSI: 1e-24, siUnit: "m²", default: 0.16, min: 0, max: 1e4 },
    { key: "sigmaAP", label: "Absorption cross-section σ_ap at λ_p", unit: "1e-20 cm²", toSI: 1e-24, siUnit: "m²", default: 0.76, min: 1e-4, max: 1e4 },
    { key: "sigmaEP", label: "Emission cross-section σ_ep at λ_p", unit: "1e-20 cm²", toSI: 1e-24, siUnit: "m²", default: 0.22, min: 0, max: 1e4 },
    { key: "tau", label: "Upper-level lifetime τ", unit: "ms", toSI: 1e-3, siUnit: "s", default: 0.951, min: 1e-4, max: 1e4 },
    { key: "heatFraction", label: "Heat fraction of the absorbed pump", unit: "", toSI: 1, siUnit: "", default: 0.087, min: 0, max: 1 },
    { key: "kappa", label: "Thermal conductivity κ", unit: "W/(m K)", toSI: 1, siUnit: "W/(m K)", default: 6.3, min: 0.1, max: 2000 },
  ],
  outputs: [
    { key: "thresholdInversion", label: "Threshold inversion β_th", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "transparencyInversion", label: "Transparency inversion σ_a/(σ_a + σ_e)", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "bleachInversion", label: "Pump bleaching inversion σ_ap/(σ_ap + σ_ep)", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "pumpAbsorbed", label: "Pump absorbed at the threshold inversion", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "pumpLeft", label: "Pump left over after the last pass", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "aseFactor", label: "Amplified spontaneous emission: factor on the threshold F", unit: "", toSI: 1, siUnit: "" },
    { key: "roundTripLoss", label: "Round-trip loss δ", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "thresholdPump", label: "Threshold pump power (incident)", unit: "W", toSI: 1, siUnit: "W" },
    { key: "outputPower", label: "Output power", unit: "W", toSI: 1, siUnit: "W" },
    { key: "slopeEfficiency", label: "Slope efficiency", unit: "%", toSI: 0.01, siUnit: "" },
    { key: "ionDensity", label: "Yb ion density", unit: "1e20 cm⁻³", toSI: 1e26, siUnit: "1/m³" },
    { key: "absorbedIntensity", label: "Absorbed pump intensity", unit: "kW/cm²", toSI: 1e7, siUnit: "W/m²" },
    { key: "temperatureRise", label: "Temperature rise through the disk η_h I_abs d/(2κ)", unit: "K", toSI: 1, siUnit: "K" },
  ],
  compute(p) {
    const pumpOptics = { pumpReflectivity: p.pumpReflectivity, leftover: p.leftoverPump };
    const op = thinDiskLaser({
      ...pumpOptics,
      thickness: p.diskThickness, spotDiameter: p.pumpSpotDiameter, doping: p.Yb_concentration, pumpPasses: p.numPasses,
      laserPasses: p.laserPasses, pump: p.pump, R_oc: p.R_oc, otherLoss: p.loss, overlap: p.overlap, lambda: p.wavelength, lambdaP: p.pumpWavelength,
      sigmaE: p.sigmaE, sigmaA: p.sigmaA, sigmaAP: p.sigmaAP, sigmaEP: p.sigmaEP, tau: p.tau, heatFraction: p.heatFraction, kappa: p.kappa,
    });
    const warnings: string[] = [];
    const reasons: Partial<
      Record<
        "pumpAbsorbed" | "pumpLeft" | "aseFactor" | "thresholdPump" | "outputPower" | "slopeEfficiency" | "absorbedIntensity" | "temperatureRise",
        string
      >
    > = {};
    const noThreshold = noThresholdReason(op, pumpOptics);
    if (noThreshold) {
      warnings.push(noThreshold);
      reasons.pumpAbsorbed = noThreshold;
      reasons.pumpLeft = noThreshold;
      reasons.aseFactor = noThreshold;
      reasons.thresholdPump = noThreshold;
      reasons.outputPower = noThreshold;
      reasons.slopeEfficiency = noThreshold;
      reasons.absorbedIntensity = noThreshold;
      reasons.temperatureRise = noThreshold;
    }
    const ase = aseWarning(op.ase);
    if (ase) warnings.push(ase);
    if (p.pumpSpotDiameter > p.diskDiameter) warnings.push("The pump spot is larger than the disk.");
    const pumpWarning = pumpWavelengthWarning(p.wavelength, p.pumpWavelength);
    if (pumpWarning) warnings.push(pumpWarning);
    return {
      values: {
        thresholdInversion: op.beta,
        transparencyInversion: op.betaTr,
        bleachInversion: op.betaBleach,
        pumpAbsorbed: op.etaAbs,
        pumpLeft: op.left,
        aseFactor: op.ase,
        roundTripLoss: op.delta,
        thresholdPump: op.pTh,
        outputPower: op.pOut,
        slopeEfficiency: op.slope,
        ionDensity: op.N,
        absorbedIntensity: op.absorbedIntensity,
        temperatureRise: op.dT,
      },
      warnings,
      reasons,
    };
  },
  checks: [
    {
      // Defaults. N = 0.1 · 1.38e28 m⁻³ = 13.8e20 cm⁻³; δ = −ln 0.97 − ln 0.99 = 0.0405095; β_th = (δ/(m d N) + σ_a)/(σ_e + σ_a) = 9.116674 %,
      // β_tr = σ_a/(σ_a + σ_e) = 0.16/2.56 = 6.25 %, β_bleach = σ_ap/(σ_ap + σ_ep) = 0.76/0.98 = 77.55102 %;
      // α_p = N(σ_ap − β(σ_ap + σ_ep)), t = e^(−α_p d); adding up 16 passes that each absorb 1 − t and lose 0.1 % at the mirrors: η_abs = 94.444188 %, 5.091348 % left;
      // g = N(βσ_e − (1 − β)σ_a) = 1.0127/cm, gL = 0.1519 with L = 1.5 mm, F = 1 + gL e^x(I₀(x) − I₁(x)) = 1.157906 at x = gL/2;
      // A = π(1.5 mm)², P_th = F h c N d β A/(λ_p τ η_abs) = 48.455649 W; slope = 0.8 η_abs (λ_p/λ)(−ln R_oc)/δ = 51.846221 %;
      // P_out = slope (200 W − P_th) = 78.570019 W; I_abs = η_abs P/A = 2.672224 kW/cm²; ΔT = η_h I_abs d/(2κ) = 36.902139 K.
      source: SOURCE,
      basis: "computed",
      inputs: {},
      expect: {
        thresholdInversion: 9.116673979436287, transparencyInversion: 6.25, bleachInversion: 77.55102040816327,
        pumpAbsorbed: 94.4441880092899, pumpLeft: 5.091348145703014, aseFactor: 1.157906233893525, roundTripLoss: 4.050954333821003,
        thresholdPump: 48.45564891641,
        outputPower: 78.57001882510379, slopeEfficiency: 51.84622076857587, ionDensity: 13.8,
        absorbedIntensity: 2.6722238876406754, temperatureRise: 36.90213940075218,
      },
      tolerance: 1e-8,
    },
  ],
});
