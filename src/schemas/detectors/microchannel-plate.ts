import { microchannelPlateSummary } from "../../physics/detectors/microchannel-plate";
import { defineSchema } from "../types";

const EBERHARDT = "Eberhardt E. H. (1979). Gain model for microchannel plates. Appl. Opt. 18, 1418–1422, doi:10.1364/AO.18.001418, eq. (7), (13), (14) and (17) " +
  "and Tables I and II: n = α/β stages for a channel of length-to-diameter ratio α, gain per stage (V/(n·V_c))^k with k = 0.75, first stage " +
  "γ·(V_in/V_c)^k with the open-area ratio γ, so G = γ(V_in/V_c)^k·(V/(n·V_c))^{k(n−1)}. Space-charge saturated gain ≈ 10⁸ × d/(1 mm), stack gain G^N and " +
  "detection efficiency QE × open-area ratio: Wiza J. L. (1979), Nucl. Instrum. Methods 162, 587–601, doi:10.1016/0029-554X(79)90734-1, §2.2. Hexagonal pitch d·√(π/(2√3·OAR)).";

export default defineSchema({
  href: "/detectors/microchannel-plate",
  inputs: [
    { key: "numPlates", label: "Number of plates", unit: "", toSI: 1, siUnit: "", default: 2, min: 1, max: 3 },
    { key: "channelDiameter", label: "Channel diameter", unit: "µm", toSI: 1e-6, siUnit: "m", default: 10, min: 2, max: 100 },
    { key: "channelLength", label: "Channel length", unit: "mm", toSI: 1e-3, siUnit: "m", default: 0.5, min: 0.05, max: 5 },
    { key: "openAreaRatio", label: "Open-area ratio", unit: "", toSI: 1, siUnit: "", default: 0.6, min: 0.05, max: 0.9 },
    { key: "appliedVoltage", label: "Voltage per plate", unit: "V", toSI: 1, siUnit: "V", default: 1000, min: 200, max: 2000 },
    { key: "stageSpacing", label: "Stage length β in channel diameters", unit: "", toSI: 1, siUnit: "", default: 2.47, min: 1, max: 10 },
    { key: "crossover", label: "Crossover potential V_c (one electron frees one)", unit: "V", toSI: 1, siUnit: "V", default: 29.4, min: 10, max: 100 },
    { key: "inputEnergy", label: "Energy of the arriving electrons", unit: "eV", toSI: 1, siUnit: "eV", default: 150, min: 50, max: 10000 },
    { key: "qe", label: "Photocathode QE", unit: "", toSI: 1, siUnit: "", default: 0.25, min: 0, max: 1 },
  ],
  outputs: [
    { key: "ldRatio", label: "L/d ratio α", unit: "", toSI: 1, siUnit: "" },
    { key: "stages", label: "Stages n along the channel", unit: "", toSI: 1, siUnit: "" },
    { key: "stageGain", label: "Gain per stage δ", unit: "", toSI: 1, siUnit: "" },
    { key: "plateGain", label: "Single-plate gain", unit: "", toSI: 1, siUnit: "" },
    { key: "gainSlope", label: "Slope of the gain curve (d ln G/d ln V)", unit: "", toSI: 1, siUnit: "" },
    { key: "stackGain", label: "Stack gain (unsaturated)", unit: "", toSI: 1, siUnit: "" },
    { key: "spaceChargeLimit", label: "Space-charge limit (one channel)", unit: "", toSI: 1, siUnit: "" },
    { key: "optimumLd", label: "Optimum L/d at this voltage", unit: "", toSI: 1, siUnit: "" },
    { key: "peakPlateGain", label: "Peak single-plate gain", unit: "", toSI: 1, siUnit: "" },
    { key: "channelPitch", label: "Channel pitch (hexagonal)", unit: "µm", toSI: 1e-6, siUnit: "m" },
    { key: "detectionEfficiency", label: "Detection efficiency (QE × open area)", unit: "%", toSI: 0.01, siUnit: "" },
  ],
  compute({ numPlates, channelDiameter, channelLength, openAreaRatio, appliedVoltage, stageSpacing, crossover, inputEnergy, qe }) {
    const r = microchannelPlateSummary({
      plates: numPlates, diameter: channelDiameter, length: channelLength, openAreaRatio, voltage: appliedVoltage, stageSpacing,
      crossover, inputEnergy, qe,
    });
    const warnings: string[] = [];
    if (r.outOfRange) warnings.push("Outside the gain model's range: fewer than 2 stages, or a gain per stage below 1 or above 4.");
    if (r.saturated) warnings.push("The unsaturated stack gain is above the one-channel space-charge limit: the last plate begins to saturate and the real gain is lower.");
    const reasons: Record<string, string> = {};
    if (!Number.isFinite(r.stackGain)) reasons.stackGain = "The stack gain is not finite: the single-plate gain is undefined or the product of the plates overflows.";
    if (!Number.isFinite(r.plateGain)) reasons.plateGain = "The single-plate gain is undefined for these inputs.";
    if (!Number.isFinite(r.pitch)) reasons.channelPitch = "The open-area ratio exceeds the hexagonal packing limit π/(2√3) ≈ 0.907.";
    return {
      values: {
        ldRatio: r.ld, stages: r.stages, stageGain: r.stageGain, plateGain: r.plateGain, gainSlope: r.slope, stackGain: r.stackGain,
        spaceChargeLimit: r.limit, optimumLd: r.optimumLd, peakPlateGain: r.peakPlateGain, channelPitch: r.pitch,
        detectionEfficiency: r.detection,
      },
      warnings,
      reasons,
    };
  },
  checks: [
    {
      // Table II, the plate in its finished tube (Table I column d: β = 2.47, V_c = 29.4 V, 150 V input, γ = 0.6, α = 40): gain 1000 at 821 V
      // and a gain of 1.51 per stage. Here 1013 and 1.505; the printed constants are rounded, so the gain is checked in tests/published-examples.test.ts.
      source: EBERHARDT,
      basis: "printed",
      inputs: { numPlates: 1, channelDiameter: 12.5, channelLength: 0.5, appliedVoltage: 821 },
      expect: { ldRatio: 40, stages: 16.2, stageGain: 1.51 },
      tolerance: 0.005,
    },
    {
      // Two plates, 10 µm, L = 0.5 mm: α = 50, n = 50/2.47 = 20.242915; δ = (1000/(20.242915·29.4))^0.75 = 1.4758245;
      // δ₁ = 0.6·(150/29.4)^0.75 = 2.0368507; G = δ₁·δ^19.242915 = 3644.8514; G² = 1.3284942e7 above 1e8·0.01 = 1e6.
      // Best n: ln(34.013605/n) = (n − 1)/n gives n = 13.476706, L/d = 33.287464, G = 11785.037; pitch = 10·√(π/(2√3·0.6)) = 12.294305 µm; η = 15 %.
      source: EBERHARDT,
      basis: "computed",
      inputs: {},
      expect: {
        ldRatio: 50, stages: 20.242914979757085, stageGain: 1.475824493679235, plateGain: 3644.8513820139856, stackGain: 13284941.59696926,
        gainSlope: 14.432186234817813, spaceChargeLimit: 1e6, optimumLd: 33.28746380359112, peakPlateGain: 11785.036557728032,
        channelPitch: 12.294305471213825, detectionEfficiency: 15,
      },
      tolerance: 1e-8,
    },
  ],
});
