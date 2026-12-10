import {
  ballisticFraction, focalPeakIntensity, gaussianPulsePeakPower, multiphotonFwhm, multiphotonVolume, pulseEnergy, twoPhotonVectorialVolume,
} from "../../physics/imaging/multiphoton-focus";
import { defineSchema } from "../types";

const ZIPFEL = "Zipfel W. R., Williams R. M., Webb W. W. (2003). Nonlinear magic: multiphoton microscopy in the biosciences. " +
  "Nature Biotechnology 21, 1369–1377. https://doi.org/10.1038/nbt899 (1/e radii of the squared PSF: ω_xy = 0.320 λ/(√2 NA) for NA ≤ 0.7 and " +
  "0.325 λ/(√2 NA^0.91) for NA > 0.7, ω_z = 0.532 λ/(√2 (n − √(n² − NA²))); FWHM = 2√(ln 2) ω; V = π^(3/2) ω_xy² ω_z, and the vectorial " +
  "volume is V/0.68, p. 1371).";
const PULSE = "Gaussian pulse: Diels J.-C., Rudolph W. (2006). Ultrashort Laser Pulse Phenomena, 2nd ed., Academic Press, ch. 1, " +
  "https://doi.org/10.1016/b978-012215493-5/50002-1 (P_peak = 2√(ln 2/π)·E/τ_FWHM); peak intensity P_peak/(2π ω_xy²) from the Zipfel et al. " +
  "(2003) Gaussian focus, https://doi.org/10.1038/nbt899; ballistic excitation at depth z: exp(−µz), and the two-photon signal at constant " +
  "surface power falls as exp(−2µz).";

export default defineSchema({
  href: "/imaging/two-photon-microscopy",
  inputs: [
    { key: "wavelength", label: "Excitation wavelength", unit: "nm", toSI: 1e-9, siUnit: "m", default: 800, min: 680, max: 1300 },
    { key: "na", label: "Objective NA", unit: "", toSI: 1, siUnit: "", default: 0.8, min: 0.1, max: 1.7 },
    { key: "pulseWidth", label: "Pulse width, FWHM", unit: "fs", toSI: 1e-15, siUnit: "s", default: 100, min: 10, max: 1000 },
    { key: "repRate", label: "Repetition rate", unit: "MHz", toSI: 1e6, siUnit: "Hz", default: 80, min: 0.1, max: 250 },
    { key: "avgPower", label: "Average power at the surface", unit: "mW", toSI: 1e-3, siUnit: "W", default: 30, min: 0.1, max: 500 },
    { key: "refractiveIndex", label: "Refractive index of the sample", unit: "", toSI: 1, siUnit: "", default: 1.33, min: 1, max: 1.8 },
    { key: "scatteringCoeff", label: "Scattering coefficient", unit: "cm⁻¹", toSI: 100, siUnit: "1/m", default: 100, min: 0, max: 500 },
    { key: "exposureDepth", label: "Focus depth", unit: "µm", toSI: 1e-6, siUnit: "m", default: 200, min: 0, max: 2000 },
  ],
  outputs: [
    { key: "lateral", label: "Lateral FWHM (2P)", unit: "nm", toSI: 1e-9, siUnit: "m" },
    { key: "axial", label: "Axial FWHM (2P)", unit: "µm", toSI: 1e-6, siUnit: "m" },
    { key: "volume", label: "Excitation volume, Gaussian fit", unit: "fL", toSI: 1e-18, siUnit: "m³" },
    { key: "vectorialVolume", label: "Excitation volume, vectorial (V/0.68)", unit: "fL", toSI: 1e-18, siUnit: "m³" },
    { key: "pulseEnergy", label: "Pulse energy", unit: "nJ", toSI: 1e-9, siUnit: "J" },
    { key: "peakPower", label: "Peak power", unit: "kW", toSI: 1e3, siUnit: "W" },
    { key: "peakIntensity", label: "Peak intensity at the focus, surface value", unit: "TW/cm²", toSI: 1e16, siUnit: "W/m²" },
    { key: "intensityAtDepth", label: "Peak intensity at the focus depth (ballistic)", unit: "TW/cm²", toSI: 1e16, siUnit: "W/m²" },
    { key: "ballisticPower", label: "Ballistic power at depth", unit: "mW", toSI: 1e-3, siUnit: "W" },
    { key: "relativeSignal", label: "Relative 2P signal at depth, exp(−2µz)", unit: "", toSI: 1, siUnit: "" },
    { key: "scatteringLength", label: "Scattering length 1/µ", unit: "µm", toSI: 1e-6, siUnit: "m" },
  ],
  validate({ na, refractiveIndex }) {
    if (!(na < refractiveIndex)) return `The NA (${na}) must be smaller than the refractive index (${refractiveIndex}).`;
    return undefined;
  },
  compute({ wavelength, na, pulseWidth, repRate, avgPower, refractiveIndex, scatteringCoeff, exposureDepth }) {
    const fwhm = multiphotonFwhm(wavelength, refractiveIndex, na, 2);
    const peakPower = gaussianPulsePeakPower(avgPower, repRate, pulseWidth);
    const peakIntensity = focalPeakIntensity(peakPower, wavelength, na);
    const fraction = ballisticFraction(exposureDepth, scatteringCoeff);
    const noScattering = "With no scattering, the scattering length is infinite.";
    return {
      values: {
        lateral: fwhm.lateral,
        axial: fwhm.axial,
        volume: multiphotonVolume(wavelength, refractiveIndex, na, 2),
        vectorialVolume: twoPhotonVectorialVolume(wavelength, refractiveIndex, na),
        pulseEnergy: pulseEnergy(avgPower, repRate),
        peakPower,
        peakIntensity,
        intensityAtDepth: peakIntensity * fraction,
        ballisticPower: avgPower * fraction,
        relativeSignal: fraction ** 2,
        scatteringLength: scatteringCoeff > 0 ? 1 / scatteringCoeff : NaN,
      },
      warnings: scatteringCoeff > 0 ? [] : [noScattering],
      reasons: { scatteringLength: noScattering },
    };
  },
  checks: [
    {
      // 920 nm, NA 0.5 (≤ 0.7 branch), n 1.33: ω_xy = 0.320 λ/(√2 NA), ω_z = 0.532 λ/(√2 (n − √(n² − NA²))), FWHM = 2√(ln 2) ω,
      // V = π^(3/2) ω_xy² ω_z. Independent scratch script: lateral 693.25902126 nm, axial 5.90663738732 µm, V 3.42395461870 fL, V/0.68 5.03522738044 fL.
      source: ZIPFEL,
      basis: "computed",
      inputs: { wavelength: 920, na: 0.5, refractiveIndex: 1.33 },
      expect: { lateral: 693.2590212571114, axial: 5.906637387318169, volume: 3.4239546186966217, vectorialVolume: 5.035227380436208 },
      tolerance: 1e-8,
    },
    {
      // Page defaults: 800 nm, NA 0.8 (> 0.7 branch), 100 fs, 80 MHz, 30 mW, µ = 100 cm⁻¹ = 10⁴ m⁻¹, z = 200 µm.
      // E = 30 mW/80 MHz = 0.375 nJ; P_peak = 2√(ln 2/π)·E/τ = 3.5228898 kW; I₀ = P_peak/(2π ω_xy²) = 1.10516282 TW/cm²;
      // exp(−µz) = exp(−2): I(z) = 0.149567523 TW/cm², P(z) = 4.0600585 mW, exp(−2µz) = exp(−4) = 0.0183156389; 1/µ = 100 µm.
      source: PULSE,
      basis: "computed",
      inputs: {},
      expect: {
        lateral: 375.0500158589722, axial: 1.873271760568729, pulseEnergy: 0.375, peakPower: 3.522889795123693,
        peakIntensity: 1.105162818334906, intensityAtDepth: 0.14956752304192766, ballisticPower: 4.060058497098381,
        relativeSignal: 0.018315638888734182, scatteringLength: 100,
      },
      tolerance: 1e-8,
    },
  ],
});
