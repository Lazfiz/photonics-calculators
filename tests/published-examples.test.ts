// Worked examples and tables from documents we read, against the calculators as the pages and the API run them. Each expected
// value is the printed one; the tolerance covers its rounding. Where the printed value and the site disagree, the comment says so.
import test from "node:test";
import assert from "node:assert/strict";

import { darkCurrentRatio } from "../src/physics/detectors/dark-current";
import { seibCollection, seibDiffusionMtf } from "../src/physics/detectors/sensor-mtf";
import { multipleWavelengthExposure } from "../src/physics/laser-safety/multiple-wavelength";
import { SPECIALTY_FIBERS, specialtyCutoff } from "../src/physics/fiber-optics/specialty-fiber";
import { POLARIZERS, POLARIZER_IDS } from "../src/physics/polarization/polarizer-types";
import { czernyTurner, fitPolynomial, wavelengthToPixel } from "../src/physics/spectroscopy/spectral-calibration";
import { beamWanderVariance, beamWanderVarianceDiffracting } from "../src/physics/free-space-comms/turbulence";
import { medianVarianceFactor } from "../src/physics/imaging/denoising";
import { biaxialIndices } from "../src/physics/materials/biaxial-data";
import { KERR_MEDIA, kerrValuesAt } from "../src/physics/materials/kerr-index";
import { SHG_CRYSTALS } from "../src/physics/materials/nonlinear-crystals";
import { crystalIndices } from "../src/physics/materials/uniaxial-data";
import { incoherentLosslessFaces, staggeredDesignWavelengths } from "../src/physics/thin-film/edge-filter";
import { heatMirrorCoating, paneResponse } from "../src/physics/thin-film/low-emissivity";
import { phaseShiftAtDesign } from "../src/physics/thin-film/phase-shift-coating";
import { stopBandHalfWidth } from "../src/physics/thin-film/quarter-wave-stack";
import { stackResponse } from "../src/physics/thin-film/transfer-matrix";
import { k_B, q } from "../src/physics/constants";
import { findSchema } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

function run(href: string, inputs: Record<string, number | string>): Record<string, number> {
  const schema = findSchema(href);
  assert.ok(schema, href);
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  if (!parsed.ok) throw new Error(parsed.error);
  return runSchema(schema, parsed.values).outputs as Record<string, number>;
}

function near(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: ${actual} vs ${expected} ± ${tol}`);
}

// Stanford Research Systems, Model SR830 DSP Lock-In Amplifier manual, revision 2.2 (6/2005).
const LOCK_IN = "/detectors/lockin-amplifier";

test("lock-in filter noise bandwidths: SR830 manual, p. 3-21, 1/(4T), 1/(8T), 3/(32T), 5/(64T) for 6 to 24 dB/oct", () => {
  [1 / 4, 1 / 8, 3 / 32, 5 / 64].forEach((enbw, i) => {
    near(run(LOCK_IN, { timeConstant: 1, filterOrder: i + 1 }).enbw, enbw, 1e-9, `${6 * (i + 1)} dB/oct`);
  });
});

test("lock-in noise: SR830 manual, pp. 3-1 and 3-17", () => {
  // 5 nV/√Hz behind one RC stage of 100 ms: 2.5 Hz and 7.9 nV rms at the input.
  const rc = run(LOCK_IN, { noiseDensity: 5, timeConstant: 0.1, filterOrder: 1 });
  near(rc.enbw, 2.5, 1e-9, "ENBW");
  near(rc.outputNoise, 7.9, 0.05, "noise, nV rms");
  // A 10 nV sine (rms here, 14.14 nV peak) in 5 nV/√Hz: 10 µV against 1.6 mV in 100 kHz after a gain of 1000; in 0.01 Hz
  // (one RC stage of 25 s) the noise is 0.5 nV and the signal-to-noise ratio 20.
  const narrow = run(LOCK_IN, {
    signalAmp: 0.01 * Math.SQRT2, noiseDensity: 5, inputBandwidth: 1e5, timeConstant: 25, filterOrder: 1,
    signalFreq: 1e4, refFreq: 1e4, phaseShift: 0,
  });
  near(narrow.enbw, 0.01, 1e-12, "detection bandwidth");
  near(narrow.outputNoise, 0.5, 1e-9, "noise, nV rms");
  near(narrow.snrInput, 10 / 1600, 1e-4, "SNR in 100 kHz");
  near(narrow.snrOutput, 20, 1e-6, "SNR in 0.01 Hz");
});

test("Johnson noise at 300 K: SR830 manual, pp. 3-17 and 3-21", () => {
  const nanovolts = (resistance: number, bandwidth: number) =>
    run("/detectors/thermal-noise", { resistance, bandwidth, temperature: 300 }).voltage * 1e9;
  near(nanovolts(1, 1), 0.13, 0.005, "0.13√R nV/√Hz");
  near(nanovolts(2000, 1), 5.8, 0.05, "2 kΩ"); // printed from the rounded 0.13√R
  near(nanovolts(1, 300e3), 70, 1, "70√R nV in 300 kHz");
  const r50 = nanovolts(50, 1);
  assert.ok(r50 > 0.85 && r50 < 1, `50 Ω, "almost 1 nV/√Hz": ${r50}`);
});

// Bruker Optics, Guide for Infrared Spectroscopy.
test("infrared windows at 2000 cm⁻¹ (5 µm): Bruker guide, p. 8, index and reflection loss per surface", () => {
  // Not compared: sapphire, printed n = 1.75 against 1.624 here (Malitson's formula); fused silica, opaque at 5 µm here.
  const rows: [string, number, number][] = [
    ["si", 3.42, 30], ["caf2", 1.4, 2.8], ["baf2", 1.45, 3.3], ["zns", 2.25, 15], ["ge", 4.01, 36], ["nacl", 1.52, 4.5],
    ["znse", 2.43, 17], ["kbr", 1.54, 4.5], ["csi", 1.74, 7.3], ["krs5", 2.38, 17], ["diamond", 2.4, 17],
  ];
  for (const [material, n, R] of rows) {
    const w = run("/materials/transparency-range", { material, wavelength: 5000 });
    // Diamond is printed as 2.40; the site gives 2.378.
    near(w.n, n, material === "diamond" ? 0.025 : 0.01, `${material} n`);
    near(w.reflectance, R, 0.5, `${material} R, %`);
    near(100 * run("/polarization/fresnel-polarization", { n1: 1, n2: n, k2: 0, thetaIDeg: 0 }).Rs, R, 0.5, `${material} R from the printed n`);
  }
});

test("force constants of HCl and CO: Bruker guide, p. 14 (after Siebert), 4.81 and 18.56 N/cm", () => {
  // The printed constants follow from the observed fundamental; the page gives k = μ(2πcω_e)² of the harmonic frequency, so
  // it is scaled here by (fundamental/ω_e)².
  for (const [molecule, k] of [["hcl", 481], ["co", 1856]] as const) {
    const r = run("/spectroscopy/infrared-spectroscopy", { molecule });
    near(r.forceConstant * (r.fundamental / r.harmonicFrequency) ** 2, k, 1, molecule);
  }
});

test("FT-IR line shapes: Herres & Gronholz, Understanding FT-IR Data Processing, pp. 9-10", () => {
  const ftir = (apodization: string) => run("/spectroscopy/ftir-resolution", { apodization, maxOPD: 1, spectralRange: 15800 });
  near(ftir("boxcar").ilsFwhm, 0.61, 0.01, "boxcar width × L");
  near(Math.abs(ftir("boxcar").sidelobe), 22, 0.5, "boxcar sidelobe, %");
  // The text also gives "roughly 0.9/L" for the 3-term Blackman-Harris; its own coefficients give 1.137/L, as here.
  near(ftir("triangular").ilsFwhm, 0.9, 0.05, "triangular width × L");
  near(ftir("happ-genzel").ilsFwhm, 0.9, 0.05, "Happ-Genzel width × L");
  // Sampling for a 15800 cm⁻¹ band: 1/31600 cm.
  near(ftir("boxcar").sampleStep, 1e4 / 31600, 1e-9, "sample step, µm");
});

test("empty-cell fringes: PIKE Technologies, Application Note 0501, 6 fringes from 2589.47 to 2033.43 cm⁻¹ are 0.0539 mm", () => {
  const { fsrFrequency } = run("/spectroscopy/etalon-fsr", { n: 1, d: 53.9, theta: 0 });
  // The gap is printed to 0.1 µm, 0.2 %. 1 cm⁻¹ is 29.9792458 GHz.
  near(fsrFrequency / 29.9792458, (2589.47 - 2033.43) / 6, 0.17, "fringe spacing, cm⁻¹");
});

// A. Yariv, Coupled-mode theory for guided-wave optics, IEEE J. Quantum Electron. QE-9, 919 (1973).
test("acousto-optic switching in GaAs: Yariv 1973, eq. 94, M = 1e-13 s³/kg, 5 mm, 1 µm need 20 W/cm²", () => {
  const { powerFor100 } = run("/materials/acousto-optic", { material: "custom", wavelength: 1000, m2: 100, length: 5, height: 1, n: 3.5, velocity: 5150 });
  near(powerFor100 / (0.5 * 0.1), 20, 1e-6, "W/cm² over the 5 mm × 1 mm face");
});

test("electro-optic half-wave voltage of GaAs: Yariv 1973, eq. 73, n³r = 59e-12 m/V, 1 µm: 1e6 V/m over 0.85 cm", () => {
  const { halfWaveRetardation } = run("/materials/electro-optic", { material: "custom", geometry: "longitudinal", wavelength: 1000, n: 3.5, r: 59 / 3.5 ** 3 });
  near(halfWaveRetardation, 1e6 * 0.85e-2, 50, "V"); // 0.85 cm is rounded
});

// Hamamatsu, Characteristics and use of infrared detectors, SD-12 (cat. no. KIRD9001E03, Nov. 2004).
test("InGaAs photodiodes: Hamamatsu SD-12, E_g = 0.73 eV and a 1.7 µm cutoff; photon energy 1.24 eV at 1 µm", () => {
  const r = run("/detectors/ingaas-parameters", { temperature: 300, indiumFraction: 0.53 });
  near(r.bandGap, 0.73, 0.01, "E_g");
  near(r.cutoff, 1700, 50, "cutoff, nm");
  near(1 / run("/detectors/responsivity", { quantumEfficiency: 1, wavelength: 1000 }).idealResponsivity, 1.24, 0.005, "hc/λ in eV");
});

// University of Nebraska-Lincoln, Laser Safety Calculation Guide (created 7/24), after ANSI Z136.1-2022.
const SAFETY = "/laser-safety/";

test("exposure limits: Nebraska guide, pp. 5-6, 693 nm for 0.25 s and one 0.8 ns pulse at 500 nm", () => {
  const cw = run(`${SAFETY}mpe`, { wavelength: 693, exposure: 0.25 });
  near(cw.radiantExposure / 10, 0.636, 0.0005, "mJ/cm²");
  near(cw.irradiance / 10, 2.55, 0.005, "mW/cm²");
  const visible = run(`${SAFETY}aversion-response`, { wavelength: 693 });
  near(visible.radiantExposure, 0.636, 0.0005, "aversion response, mJ/cm²");
  near(visible.irradiance, 2.55, 0.005, "aversion response, mW/cm²");
  // 2e-7 J/cm² per pulse and 2e-6 W/cm² at 10 Hz, here as the energy and average power through 7 mm; one pulse decides.
  const pulsed = run(`${SAFETY}pulsed-mpe`, { wavelength: 500, pulseEnergy: 220, pulseDuration: 0.8, prf: 10, exposureTime: 0.25, beamDiam: 1 });
  const cm2 = Math.PI * 0.35 ** 2;
  near(pulsed.maxPulseEnergy / 1e6 / cm2, 2e-7, 1e-12, "J/cm²");
  near(pulsed.maxAveragePower / 1e3 / cm2, 2e-6, 1e-11, "W/cm²");
  assert.equal(pulsed.bindingRule, 1);
  assert.equal(pulsed.pulses, 3);
});

test("hazard distances of 250 mW at 693 nm: Nebraska guide, pp. 7-8, 111.58 m direct, 50 m specular, 2.5 cm diffuse", () => {
  // The guide takes 1/e diameters and divergences, 1 mrad, and leaves out the beam's own diameter (1 mm here).
  const nohd = (power: number) =>
    run(`${SAFETY}nohd`, { power, wavelength: 693, exposure: 0.25, beamDia: 1, divergence: 1, beamDefinition: "1/e" }).nohd;
  near(nohd(250), 111.58, 0.2, "direct, m"); // printed from the rounded 1.27 and 2.55 mW/cm²
  near(nohd(0.2 * 250), 50, 0.5, "specular from a 20 % surface, m");
  // A diffuse surface of 20 %: the irradiance is down to 2.55 mW/cm² at 2.5 cm. The page's own hazard distance averages
  // over the 7 mm pupil, so the irradiances are compared.
  const diffuse = run(`${SAFETY}diffuse-reflection`, { power: 250, wavelength: 693, beamDiameter: 0.1, surfaceReflectance: 0.2, viewingDistance: 0.025 });
  near(diffuse.irradiance / 10, 2.55, 0.01, "diffuse, mW/cm²");
});

test("eyewear for 250 mW at 693 nm: Nebraska guide, p. 10, 650 mW/cm² over 7 mm and an optical density of 2.4", () => {
  near(run(`${SAFETY}optical-density`, { power: 250, wavelength: 693, exposure: 0.25, beamDiam: 1, safetyFactor: 1 }).od, 2.4, 0.05, "OD");
  const r = run(`${SAFETY}od-requirements`, { power: 250, beamDiameter: 1, validatedMpeIrradiance: 0.00255, aperture: 7, safetyFactor: 1 });
  near(r.irradiance * 1e3, 650, 1, "mW/cm²");
  near(r.od, 2.4, 0.05, "OD from the supplied limit");
});

// Guidance on the Safe Use of Lasers in Trinity College Dublin, Short Course for Laser Users, Ed. 2017.
test("exposure limits from 200 nm to 0.2 mm: Trinity College Dublin guide, p. 64, Annex 3", () => {
  // [nm, s, W/m², mW through the aperture]
  const rows: [number, number, number, number][] = [
    [420, 0.25, 25.44, 0.98], [480, 0.25, 25.44, 0.98], [600, 0.25, 25.44, 0.98], [750, 10, 12.59, 0.49], [800, 10, 15.85, 0.61],
    [850, 10, 19.95, 0.77], [900, 10, 25.12, 0.97], [950, 10, 31.62, 1.2], [1000, 10, 39.81, 1.5], [1100, 10, 50, 1.9],
    [1170, 10, 114.54, 4.4], [1190, 10, 262.4, 10], [1450, 10, 1000, 9.6], [1550, 10, 1000, 9.6], [2000, 10, 1000, 9.6],
    [10600, 10, 1000, 9.6], [200000, 10, 1000, 95],
  ];
  for (const [wavelength, exposure, irradiance, power] of rows) {
    const r = run(`${SAFETY}mpe`, { wavelength, exposure });
    near(r.irradiance / irradiance, 1, 0.001, `${wavelength} nm, W/m²`);
    near(r.maxPowerNarrowBeam / power, 1, 0.03, `${wavelength} nm, mW`); // two digits printed
  }
  // Ultraviolet: the guide follows IEC 60825-1, with a 1 mm aperture at 10 s and C₂ = 10^(0.2(λ − 295)). So does the site's
  // Class 1 limit. Its exposure limit follows ICNIRP 2013, with 3.5 mm at 10 s and 1 nm steps, and allows more.
  for (const [wavelength, power] of [[200, 0.0024], [305, 0.0079], [308, 0.031], [310, 0.079], [312, 0.2], [350, 0.79]]) {
    const r = run(`${SAFETY}ansi-iec-comparison`, { wavelength, exposureTime: 10 });
    assert.equal(r.aelStop, 1);
    near(((r.aelEnergy / 10) * 1e3) / power, 1, 0.03, `${wavelength} nm, mW`);
  }
  // Not compared: 1200-1400 nm. The guide has 400 W/m² throughout, a constant C₇ = 8; C₇ here rises with wavelength.
});

test("flat 4 mm beam of 10 W: Trinity College Dublin guide, p. 47, 8e5 W/m²", () => {
  const { avgIrradiance } = run(`${SAFETY}power-density`, { profile: "tophat", power: 10, diameter: 4 });
  near(avgIrradiance * 1e4, 8e5, 0.05e5, "W/m²");
});

// Gray Cancer Institute, Getting the best out of photodiode detectors (2005), table on p. 3: 100 Hz, 960 nm, feedback
// 1 GΩ, amplifier bias current 1 pA, input noise voltage 15 nV/√Hz. The temperature isn't given; 300 K here.
const Q = 1.602176634e-19;
const KT4 = 4 * 1.380649e-23 * 300;

test("photodiode noise: Gray Cancer Institute note, p. 3, two silicon diodes with and without the amplifier", () => {
  // Dark current A, shunt Ω, capacitance pF; printed dark-current noise, shunt noise, total A; NEP with and without amplifier, W.
  const diodes = [
    { dark: 1e-11, shunt: 1e9, C: 65, shot: 1.8e-14, johnson: 4e-14, total: 6e-14, nepAll: 1e-13, nep: 7e-14, tol: 0.06 },
    { dark: 1e-13, shunt: 5e10, C: 4300, shot: 1.7e-15, johnson: 5.7e-15, total: 2.3e-13, nepAll: 3.8e-13, nep: 9.9e-15, tol: 0.055 },
  ];
  for (const d of diodes) {
    const own = run("/detectors/nep", { darkCurrent: d.dark * 1e9, responsivity: 0.6, bandwidth: 100, loadResistor: d.shunt, temperature: 300 });
    near(own.shotNoise / d.shot, 1, d.tol, "dark-current noise");
    near(own.thermalNoise / d.johnson, 1, d.tol, "shunt noise");
    near(own.nep / d.nep, 1, d.tol, "NEP of the diode");
    // The page has one input for current noise: bias current, dark current and shunt go in together.
    const inputNoiseCurrent = Math.sqrt(2 * Q * (1e-12 + d.dark) + KT4 / d.shunt) * 1e15;
    const all = run("/detectors/photodiode-tia-noise", {
      wavelength: 960, qe: (0.6 * 1239.842) / 960, inputNoiseCurrent, inputNoiseVoltage: 15, inputCapacitance: d.C, gbw: 10,
      bandwidth: 1e-4, feedbackResistance: 1000, temperature: 300,
    });
    near(all.inputNoise / d.total, 1, d.tol, "total noise");
    near(all.nep / d.nepAll, 1, d.tol, "NEP with the amplifier");
  }
});

test("avalanche photodiode noise: Gray Cancer Institute note, p. 3, gain 60, F = 3.7, 2.6e-12 A and 8.6e-14 W", () => {
  // The printed noise follows if the 1 nA dark current is the multiplied one, 1 nA/60 before the gain; 30 A/W is 0.5 × 60.
  const M = 60, F = 3.7, base = 2 - 1 / M;
  const r = run("/detectors/linear-mode-avalanche", {
    material: "custom", gain: M, ionizationRatio: (F - base) / (M - base), quantumEff: (0.5 * 1239.842) / 960, wavelength: 960,
    bandwidth: 100, darkCurrent: 1e-9 / M, incidentPower: 0, loadResistance: 1e9, temperature: 300,
  });
  near(r.excessNoise, F, 1e-9, "F");
  near(r.totalNoise, 2.6e-12, 0.1e-12, "noise, A");
  near(r.nep, 8.6e-14, 0.35e-14, "NEP, W");
});

// Papers in the open-access repository of the Caltech library, authors.library.caltech.edu.

// G. Rempe et al., Measurement of ultralow losses in an optical interferometer, Opt. Lett. 17, 363 (1992).
test("cavity ring-down: Rempe et al. 1992, 1.6 ppm per mirror, 4 mm: 8.2 µs and a finesse of 1.9e6 to 2e6", () => {
  // The page starts at a length of 1 cm. The decay time is proportional to the length, the linewidth to its inverse.
  const r = run("/spectroscopy/cavity-ring-down", { mirrorReflectivity: 99.99984, cavityLength: 10, sampleAbsorbance: 0 });
  near(r.tau0 * 0.04, 8.2, 0.3, "decay time at 4 mm, µs"); // the loss is rounded to 0.1 ppm
  near(r.finesse, 1.95e6, 0.05e6, "finesse");
  near(r.modeFwhm / 0.04, 20, 1.5, "linewidth at 4 mm, kHz"); // "approximately 20 kHz"
});

// C. J. Hood, H. J. Kimble, J. Ye, Characterization of high-finesse mirrors, Phys. Rev. A 64, 033804 (2001), manuscript.
test("high-finesse mirrors: Hood et al. 2001, coating transmission, finesse and spacing of the modes", () => {
  // λ/4 stacks of n = 2.0411 and 1.455 on 1.5098: 14.6 ppm with 35 layers, 7.3 ppm with 37 (eq. 8 gives 7.40 with these indices).
  for (const [pairs, layers, ppm] of [[17, 35, 14.6], [18, 37, 7.3]]) {
    const r = run("/thin-film/dielectric-high-reflector", { nH: 2.0411, nL: 1.455, nSub: 1.5098, nInc: 1, designWl: 852, pairs });
    assert.equal(r.layerCount, layers);
    near((100 - r.reflectance) * 1e4, ppm, 0.15, `${layers} layers, ppm`);
  }
  // Transmission 4.3 ppm and loss 2.2 ppm per mirror: a finesse of 480 000 ± 10 000.
  const cavity = run("/spectroscopy/cavity-ring-down", { mirrorReflectivity: 100 - 6.5e-4, cavityLength: 10, sampleAbsorbance: 0 });
  near(cavity.finesse, 480e3, 10e3, "finesse");
  // A 10 µm cavity: 15 THz, or 36 nm at 852 nm.
  const short = run("/spectroscopy/etalon-fsr", { n: 1, d: 10, R: 0.9, wavelength: 852 });
  near(short.fsrFrequency / 1e3, 15, 0.05, "THz");
  near(short.fsrWavelength, 36, 0.5, "nm");
});

test("solid quartz etalon, R = 0.9: Peterson & Yariv, Appl. Opt. 5, 985 (1966), a finesse of 30 without scattering", () => {
  near(run("/spectroscopy/etalon-fsr", { n: 1.457, d: 6000, R: 0.9, wavelength: 632.8 }).finesse, 30, 0.5, "etalon");
  near(run("/thin-film/fabry-perot-filter", { nCavity: 1.457, spacing: 5000, reflectance: 0.9, wlCenter: 632.8 }).finesse, 30, 0.5, "filter");
});

test("ring cavity and shot noise: Willke et al., Opt. Lett. 23, 1704 (1998), 42 cm is 713 MHz; 50 mA", () => {
  near(run("/wave-optics/ring-cavity", { roundTripLength: 420, mirrorR: 1000, numMirrors: 3 }).fsr, 713, 1, "MHz");
  // Relative power noise of 2.8e-9 /√Hz is 1 dB above the shot noise of 50 mA.
  const relative = run("/detectors/shot-noise", { photocurrent: 0.05, bandwidth: 1 }).iShot / 0.05;
  near(20 * Math.log10(2.8e-9 / relative), 1, 0.3, "dB above shot noise");
});

// B. Rodenburg et al., Simulating thick atmospheric turbulence in the lab, New J. Phys. 16, 033020 (2014), arXiv:1301.7454v3.
test("turbulence over 1 km: Rodenburg et al. 2014, C_n² = 1.8e-14 m^(-2/3), 785 nm: r₀ = 24.4 mm, σ_χ² = 0.197", () => {
  const ao = run("/free-space-comms/adaptive-optics", { c2n: 1.8e-14, wavelength: 785, range: 1, diameter: 18.2 });
  const sc = run("/free-space-comms/scintillation", { cz: 1.8e-14, wavelength: 785, distance: 1, apertureDiameter: 0.182 });
  for (const r of [ao, sc]) {
    near(r.friedParameter * 10, 24.4, 0.05, "r₀, mm");
    near(r.rytovVariance / 4, 0.197, 0.002, "log-amplitude variance"); // σ_R² = 4σ_χ²
  }
  const fade = run("/free-space-comms/fade-probability", { cn2: 1.8e-14, wavelength: 785, distance: 1 });
  near(fade.rytovVariance / 4, 0.197, 0.002, "log-amplitude variance, fade page");
  // Power variance through the 18.2 cm aperture: printed 7.04e-3 from an integral, 7.7e-3 from the page's approximation.
  near(sc.scintillationAperture / 7.04e-3, 1, 0.1, "power variance");
});

test("lateral resolution: Zhang et al., J. Biomed. Opt. 17, 020501 (2012), 0.51λ/NA, 220 nm at NA 1.23 and 532 nm", () => {
  near(run("/imaging/resolution", { na: 1.23, wavelength: 532 }).fwhm, 220, 5, "nm");
});

test("Rayleigh resolution: Zheng et al., Nature Photon. 7, 739 (2013), NA 0.5 at 632 nm resolves 0.78 µm lines", () => {
  near(run("/imaging/resolution", { na: 0.5, wavelength: 632 }).rayleigh, 780, 10, "nm");
});

// Anti-reflection coatings for submillimeter silicon lenses, Proc. SPIE (2014), authors.library.caltech.edu/records/251gy-e8978.
test("coating on silicon, n = 3.42: ideal index 1.85, 30 % uncoated, 2 % and 54 µm with n = 1.62 at 0.85 THz", () => {
  // At a tenth of the wavelength (352.7 µm), inside the page's range; the thickness scales with it.
  const r = run("/thin-film/quarter-wave", { nFilm: 1.62, nSub: 3.42, designWl: 299792458 / 0.85e12 * 1e8 });
  near(r.optimalN, 1.85, 0.005, "ideal index");
  near(r.thickness / 100, 54, 0.5, "thickness, µm");
  near(100 * r.designR, 2, 0.5, "coated, %");
  near(run("/thin-film/partial-reflector", { nFilm: 1.62, nSub: 3.42 }).quarterWaveR, 2, 0.5, "coated, %");
  near(run("/thin-film/partial-reflector", { nFilm: 1, nSub: 3.42 }).quarterWaveR, 30, 0.5, "uncoated, %");
});

// Double Bragg grating tunable filter, Proc. SPIE 5492 (2004), authors.library.caltech.edu/records/by42t-98537.
test("Bragg angles of volume gratings: Proc. SPIE 5492 (2004), 30° and 17.5° at 2000 lines/mm, 22.5° at 1530 lines/mm", () => {
  for (const [groovesPerMm, wavelength, angle] of [[2000, 500, 30], [2000, 300, 17.5], [1530, 500, 22.5]]) {
    near(run("/spectroscopy/grating-efficiency", { groovesPerMm, wavelength, order: 1 }).littrowAngle, angle, 0.05, `${wavelength} nm`);
  }
});

// Subpicosecond (320 fs) pulses from cw passively mode-locked lasers, Electron. Lett. 28, 1480 (1992).
test("picosecond pulses: Electron. Lett. 28, 1480 (1992), sech² time-bandwidth limit 0.31; 0.6 pJ in 0.33 ps is 1.9 W", () => {
  const pulse = run("/wave-optics/mode-locked-laser", { repRate: 1000, pulseDuration: 330, wavelength: 840, avgPower: 0.6 });
  near(pulse.bandwidthFrequency * 0.33, 0.31, 0.006, "Δν Δt");
  // Energy over width; 0.6 pJ is rounded by 8 %. A sech² pulse peaks at 0.88 of it, 1.60 W.
  const peak = run("/laser-safety/peak-power", { avgPower: 0.0006, repRate: 1e9, dutyCycle: 0.033 });
  near(peak.peakRectangular, 1.9, 0.16, "W");
});

test("Strehl ratio from the wavefront error: Palomar adaptive optics, exp(−σ²) at 0.4 to 2.2 µm", () => {
  const strehl = (wfeNm: number, wavelengthNm: number) => 100 * run("/imaging/strehl-ratio", { wfeNm, wavelengthNm }).marechal;
  // Proc. SPIE 6272 (2006), doi 10.1117/12.674496, Table 3: error in nm, then % at 0.4, 0.5, 0.7 and 2.2 µm. Whole percents.
  const table: [number, (number | null)[]][] = [
    [71, [29, 46, 67, 96]], [84, [18, 33, 57, 94]], [109, [5, 15, 38, 90]], [196, [null, null, 5, 73]],
  ];
  for (const [wfe, row] of table) {
    row.forEach((printed, i) => printed !== null && near(strehl(wfe, [400, 500, 700, 2200][i]), printed, 1, `${wfe} nm, column ${i + 1}`));
  }
  // The same paper: 134 and 155 nm at 0.7 µm (Table 4 and text), and 190 nm at 2.145 µm.
  for (const [wfe, wavelength, printed] of [[134, 700, 23], [155, 700, 15], [190, 2145, 73]]) near(strehl(wfe, wavelength), printed, 1, `${wfe} nm`);
  // Proc. SPIE 8447 (2012), doi 10.1117/12.926477: 105 nm is 85 % at 1.64 µm.
  near(strehl(105, 1640), 85, 0.5, "105 nm");
});

// M.-G. Suh et al., Microresonator soliton dual-comb spectroscopy, Science 354, 600 (2016), arXiv:1607.08222.
test("dual combs: Suh et al. 2016, 21.9842 and 21.9815 GHz differ by 2.6 MHz; 1535-1567 nm, 4 THz, fits in 500 MHz", () => {
  const span = 299792.458 / 1535 - 299792.458 / 1567;
  near(span, 4, 0.05, "THz");
  const r = run("/spectroscopy/dual-comb-spectroscopy", {
    repRate1: 21981.5, repRate2: 21984.2, centerWavelength: 1551, numModes: Math.round(span * 1e6 / 21984.2),
  });
  near(r.deltaFr / 1e6, 2.6, 0.15, "MHz"); // the printed rates are rounded to 0.1 MHz
  near(r.opticalBandwidth, 4, 0.05, "THz");
  const electrical = (r.opticalBandwidth * 1e6) / r.compression;
  assert.ok(electrical > 450 && electrical < 500, `MHz: ${electrical}`);
});

test("fundamental soliton: Tsang and Psaltis, Opt. Lett. 28, 1873 (2003), T₀ = 100 fs, −1 ps²/km, 1.5 /(W·km): 67 W", () => {
  const r = run("/wave-optics/soliton", { pulseWidth: 100 * 2 * Math.acosh(Math.SQRT2), beta2: -1, gamma: 1.5, peakPower: 67, distance: 100 });
  near(r.halfWidth, 100, 0.01, "T₀, fs");
  near(r.fundamentalPower, 67, 0.5, "W");
});

test("fibre delay of 11 km: Dawson et al., IEEE Photon. Technol. Lett. 4, 1063 (1992), a resolution of 18.2 kHz", () => {
  // The paper's axis has 8 passes in 0.44 ms, 5 µs/km. With the index of silica fibre it is 4.9 µs/km and 18.6 kHz.
  const r = run("/fiber-optics/fiber-delay-line", { fiberLength: 11000, refractiveIndex: 1.468, signalWavelength: 1550 });
  near((8 * r.delay) / 1e6, 0.44, 0.01, "8 passes, ms");
  near(r.fsr * 1e3, 18.2, 0.4, "kHz");
});

test("cavity mode spacing: 7.32 m is 20.49 MHz; 44.6 µm with a finesse of 4.2e5 decays at 4 MHz", () => {
  const spacing = (cavityLength: number) => run("/wave-optics/cavity-mode-spacing", { cavityLength, R1: 1e5, R2: 1e5, wavelength: 1064 }).fsr;
  // Appl. Opt. 46, 6648 (2007). The length is rounded to 1 cm.
  near(spacing(7320) * 1e3, 20.49, 0.03, "MHz");
  // J. Ye, D. W. Vernooy, H. J. Kimble, Phys. Rev. Lett. 83, 4987 (1999): κ/2π is half the linewidth. The page starts at
  // 0.1 mm; the spacing goes as 1/L.
  near((spacing(4.46) * 100 * 1e3) / 4.2e5 / 2, 4, 0.05, "κ/2π, MHz");
});

test("light in tissue: Appl. Opt. 36, 136 (1997), Tables 1 and 2, transport mean free path and effective attenuation", () => {
  const tissue = (reducedScattering: number, backgroundAbsorption: number) =>
    run("/imaging/photoacoustic", { reducedScattering, backgroundAbsorption });
  near(tissue(4, 0.381).transportMfp, 2.28, 0.005, "transport mean free path, mm");
  // The paper takes 3D = 1/(0.35 µa + µs'), the page 1/(µa + µs'), so the page is 1 to 3.2 % higher.
  const rows = [
    [4, 0.4, 2.229], [6, 0.2, 1.908], [6, 0.4, 2.714], [6, 0.6, 3.343], [8, 0.4, 3.125], [10, 0.4, 3.488],
    [4, 0.381, 2.174], [6, 0.183, 1.824], [6, 0.577, 3.277], [8, 0.191, 2.149], [8, 0.601, 3.847], [10, 0.383, 3.414],
  ];
  for (const [scattering, absorption, printed] of rows) {
    const { muEff } = tissue(scattering, absorption);
    near(muEff * Math.sqrt((0.35 * absorption + scattering) / (absorption + scattering)), printed, 0.002, `${scattering}, ${absorption} /cm`);
    assert.ok(muEff / printed > 1.005 && muEff / printed < 1.032, `${muEff} against ${printed}`);
  }
});

test("telescope fields: 65 mm behind a 50 cm f/6 telescope is 1.24°; 75 µm at f/4 on 2.5 m is about 1.5″", () => {
  // The GALEX mission and detectors, Proc. SPIE 5488 (2004), doi 10.1117/12.561488: 4096 pixels across 65 mm.
  near(run("/imaging/pixel-fov", { focalLengthMm: 3000, pixelSizeUm: 65000 / 4096, pixels: 4096 }).fullField, 1.24, 0.005, "degrees");
  // Proc. SPIE 10702 (2018), doi 10.1117/12.2313055. The page stops at 50 µm: a tenth of both sizes is the same angle.
  near(run("/imaging/pixel-fov", { focalLengthMm: 1000, pixelSizeUm: 7.5 }).ifovArcsec, 1.5, 0.05, "arcseconds");
});

test("mixing wavelengths: 792 nm with 1584 nm gives 528 nm; 1.06 µm and 1.55 µm give 3.3 µm", () => {
  // Y. Pu et al., Appl. Phys. Lett. 91, 131120 (2007): the pump, its degenerate signal and their sum.
  near(run("/wave-optics/sum-frequency", { lambda1: 1584, lambda2: 1584 }).sfgWavelength, 792, 0.5, "nm");
  near(run("/wave-optics/sum-frequency", { lambda1: 792, lambda2: 1584 }).sfgWavelength, 528, 0.5, "nm");
  // C. Bao et al., CLEO 2021, SM3A.6. Both inputs are rounded to 10 nm, which moves the result by 0.1 µm.
  near(run("/wave-optics/difference-frequency", { lambdaPump: 1060, lambdaSignal: 1550 }).idlerWavelength / 1e3, 3.3, 0.1, "µm");
});

test("Raman shifts: 1576 cm⁻¹ is 887 nm with 1031.2 nm; 535 and 853 nm are 105 and 7070 cm⁻¹ from 532 nm", () => {
  // L. Shi et al., J. Phys. Chem. B 122, 9218 (2018), doi 10.1021/acs.jpcb.8b07037. The pump is rounded to 1 nm.
  near(run("/imaging/coherent-raman", { pumpWl: 887, wavenumber: 1576 }).stokesWavelength, 1031.2, 0.7, "nm");
  // R. C. Wiens et al., Space Sci. Rev. 217, 4 (2021), doi 10.1007/s11214-020-00777-5. Whole nanometres, rounded shifts.
  const shift = (lineWavelength: number) => run("/spectroscopy/raman-shift", { laserWavelength: 532, lineWavelength }).lineShift;
  near(shift(535), 105, 1, "535 nm, /cm");
  near(shift(853), 7070, 6, "853 nm, /cm");
});

test("Doppler width: Libbrecht & Libbrecht, Am. J. Phys. 74, 1055 (2006), rubidium at 300 K, Ω₀/2π = 0.31 GHz", () => {
  // Ω₀ is the half width at 1/e, the page gives the full width at half maximum: 2 √(ln 2) times that.
  const { gaussianFwhm } = run("/spectroscopy/spectral-line-broadening", { centerWl: 780, temperature: 300, molecularMass: 85.47 });
  near((gaussianFwhm * 29.9792458) / (2 * Math.sqrt(Math.LN2)), 0.31, 0.005, "GHz");
});

test("two-photon absorption: Beyer et al., Phys. Rev. E 71, 056603 (2005), 3.5 cm/GW at 276 GW/cm² in LiNbO₃", () => {
  // βId for the three samples. The band gap only has to lie between one and two photons of 388 nm.
  for (const [thickness, printed] of [[1, 96], [0.5, 48], [0.07, 7]]) {
    const r = run("/materials/two-photon-absorption", {
      material: "custom", wavelength: 388, lambdaRef: 388, beta: 3.5, bandGap: 4, intensity: 276, thickness,
    });
    near((r.alpha2 * thickness) / 10, printed, 0.7, `${thickness} mm`);
    near(100 / r.transmission - 1, printed, 0.7, `${thickness} mm, from the transmission`);
  }
});

test("Gaussian beam divergence: Arbabi et al., Opt. Express 23, 33310 (2015), 4.8 µm, waist 240 µm: 0.36° half angle", () => {
  const { tem00Divergence } = run("/wave-optics/m2-factor", { wavelength: 4800, w0: 0.24, theta: 13 });
  near((tem00Divergence / 2e3) * (180 / Math.PI), 0.36, 0.005, "degrees");
});

test("slow light: Poon et al., Opt. Lett. 31, 456 (2006), 12 rings of 60 µm radius, slowed 22.9 to 29.2 times: 110 to 140 ps", () => {
  const delay = (nGroup: number) =>
    run("/wave-optics/slow-light", { nGroup, structureLength: 12 * 2 * 0.06, wavelength: 1551.16, bandwidth: 0.13 });
  near(delay(22.9).groupDelay * 1e3, 110, 0.5, "ps");
  near(delay(29.2).groupDelay * 1e3, 140, 0.5, "ps");
  // Printed as 17 GHz; 0.13 nm is 16.2 GHz.
  near(delay(22.9).signalBandwidth, 17, 1, "GHz");
});

test("fluorescence: Durrell et al., J. Am. Chem. Soc. 134, 14201 (2012), 1.6 ns at 1.7e8 /s is a yield of 0.27", () => {
  near(run("/spectroscopy/fluorescence-lifetime", { tau: 1.6, tauRad: 1e9 / 1.7e8, frac1: 1 }).quantumYield, 0.27, 0.005, "yield");
});

test("focus: Zhang et al. 2012, 532 nm at NA 0.63 is 0.43 µm wide; Liang & Yang 2022, NA 0.95 is 0.65 µm deep", () => {
  // J. Biomed. Opt. 17, 020501 (2012), 0.51 λ/NA.
  near(run("/imaging/psf-calculator", { wavelength: 532, na: 0.63 }).lateralFwhm / 1e3, 0.43, 0.005, "width, µm");
  // Opt. Express 30, 20321 (2022), eq. 4: 465 nm, a 50x objective and 6.5 µm pixels.
  near(run("/imaging/dof", { na: 0.95, wavelength: 465, magnification: 50, pixelSize: 6.5 }).total, 0.65, 0.005, "depth, µm");
});

test("ring-down cavity: Anderson et al., Appl. Opt. 23, 1238 (1984), 10 m, 180 and 1270 ppm per mirror: 185 and 26.24 µs", () => {
  const decay = (ppm: number) =>
    run("/spectroscopy/cavity-ring-down", { mirrorReflectivity: 100 - ppm / 1e4, cavityLength: 1000, sampleAbsorbance: 0 });
  near(decay(180).tau0, 185, 0.5, "µs");
  near(decay(1270).tau0, 26.24, 0.05, "µs"); // printed with a spread of 0.2 %
});

test("ring-down cavity: Long et al., Phys. Rev. A 81, 064502 (2010), mirrors of 99.98 %: a finesse of about 15,000", () => {
  // doi 10.1103/PhysRevA.81.064502. The length follows from the printed mode spacing of 201.970 MHz.
  const r = run("/spectroscopy/cavity-ring-down", { mirrorReflectivity: 99.98, cavityLength: 74.2171, sampleAbsorbance: 0 });
  near(r.modeSpacing, 201.97, 0.001, "MHz");
  near(r.finesse, 15000, 1000, "finesse");
});

test("mirror stacks: Agresti et al., Proc. SPIE 6286 (2006), Table I, 36 and 28 layers transmit 16.20 and 235.46 ppm", () => {
  // doi 10.1117/12.678977, the two quarter-wave designs. The indices are not printed; they follow from the thicknesses at
  // 1064 nm. Tantala: 2359.43 nm in 18 layers. All layers: 5839.41 nm, so silica is 3479.98 nm in 19 quarter waves, two of
  // them the cap. The cap is a half wave and does nothing at 1064 nm.
  const nH = 1064 / 4 / (2359.43 / 18), nL = 1064 / 4 / ((5839.41 - 2359.43) / 19);
  const ppm = (pairs: number) =>
    (100 - run("/thin-film/dielectric-high-reflector", { nH, nL, nSub: nL, designWl: 1064, pairs }).reflectance) * 1e4;
  near(ppm(17), 16.2, 0.005, "36 layers, ppm");
  near(ppm(13), 235.46, 0.05, "28 layers, ppm");
});

// Measured values. "Figure" means read from a plot, about ±5 % on a log axis; the rest is printed. Where a calculator is
// far from the measurement, the test pins the gap and the comment gives both numbers.

test("silicon dark current: Greffe et al., arXiv:2112.01691, Fig. 11, a CMOS sensor cools less than n_i predicts (not counted as a comparison)", () => {
  // Figure, me⁻/s. The measured slope is about 0.42 eV with the T^1.5 factor, against E_g/2 = 0.57 eV in the calculator:
  // from 240 K to 200 K the current drops 84 times, the calculator says 414. Below 165 K the sensor stops at 0.077 me⁻/s.
  const measured: Record<number, number> = { 240: 784, 230: 273, 220: 93, 210: 31.5, 200: 9.3 };
  const cooled = (T: number) => run("/detectors/cooling-benefit", { coolTemp: T - 273.15 }).siDarkCooled;
  const ratio = (T: number) => (measured[T] / measured[240]) / (cooled(T) / cooled(240));
  near(ratio(230), 1.3, 0.05, "measured/calculated at 230 K");
  near(ratio(220), 1.85, 0.1, "at 220 K");
  near(ratio(210), 3.0, 0.2, "at 210 K");
  near(ratio(200), 4.9, 0.3, "at 200 K");
  // With the activation energy of this sensor, 0.402 eV from the first and last point, the points between follow within 11 %.
  const own = (T: number) => run("/detectors/cooling-benefit", { coolTemp: T - 273.15, siGap: "activation", eaSi: 0.402 }).siDarkCooled;
  for (const T of [230, 220, 210, 200]) near(own(T) / own(240) / (measured[T] / measured[240]), 1, 0.11, `activation energy, ${T} K`);
});

test("silicon dark current: Teledyne e2v CCD42-40 data sheet 1B300000-A1A (2024), p. 2, note 2, typical law between 230 and 300 K", () => {
  // Non-inverted: 122·T³·exp(−6400/T) of the value at 293 K. Inverted: 1.14e6·T³·exp(−9080/T).
  const law = (T: number, factor: number, B: number) => factor * T ** 3 * Math.exp(-B / T);
  const cooled = (T: number, more = {}) => run("/detectors/cooling-benefit", { coolTemp: T - 273.15, ...more }).siDarkCooled;
  const ratio = (T: number) => cooled(T) / cooled(293) / law(T, 122, 6400);
  near(ratio(273), 0.967, 0.001, "here/data sheet at 273 K");
  near(ratio(253), 0.927, 0.001, "at 253 K");
  near(ratio(243), 0.904, 0.001, "at 243 K");
  near(ratio(230), 0.871, 0.001, "at 230 K");
  for (const [B, factor] of [[6400, 122], [9080, 1.14e6]]) {
    const own = { siGap: "activation", eaSi: (B * k_B) / q };
    for (const T of [273, 253, 230]) near(cooled(T, own) / cooled(293, own) / law(T, factor, B), 1, 0.005, `law with ${B} K at ${T} K`);
  }
  // Doubling temperature at 25 °C: 8.45 K and 6.18 K from the data sheet, 8.31 K here for generation current.
  const doubling = (B: number) => 1 / Math.log2(law(298.65, 1, B) / law(297.65, 1, B));
  near(doubling(6400), 8.447, 0.001, "K, non-inverted");
  near(doubling(9080), 6.177, 0.001, "K, inverted");
  near(run("/detectors/dark-current", {}).siGenTd / doubling(6400), 0.984, 0.001, "generation/non-inverted");
});

test("HgCdTe dark current: Smith et al., Proc. SPIE 5499 (2004), Fig. 8, 79 to 99 K follows n_i with a 0.402 eV gap", () => {
  // doi 10.1117/12.552342. Figure, e⁻/s; 0.025 at 79 K is printed. 0.402 eV is their fit to D = C·T^1.5·exp(−E_g/2kT). The
  // gap from the cutoff, 0.496 eV, is too steep: 15.4 at 99 K. A second, flat contribution shows at 79 K.
  const at = (T: number, gap: number) => 0.5 * darkCurrentRatio(T, 89, gap, "generation");
  near(at(84, 0.402), 0.1, 0.01, "84 K");
  near(at(94, 0.402), 2.1, 0.15, "94 K");
  near(at(99, 0.402), 7.5, 0.9, "99 K");
  near(at(79, 0.402), 0.0152, 0.0002, "79 K, measured 0.018 to 0.025");
  near(at(99, 0.496), 15.4, 0.1, "99 K with the cutoff gap");
});

const ETCHED_FBG_PERIOD = 524.58; // nm
/** Bragg wavelength (nm) of an etched fibre, 2·n_eff·Λ with n_eff at that wavelength. */
function etchedBragg(claddingIndex: number, coreRadius: number): number {
  let wavelength = 1515;
  for (let i = 0; i < 20; i++) {
    const fibre = { wavelength, coreIndex: 1.454, claddingIndex, coreRadius };
    wavelength = 2 * ETCHED_FBG_PERIOD * run("/fiber-optics/fiber-characterization", fibre).nEff;
  }
  return wavelength;
}

test("etched Bragg grating: Liang et al., Appl. Phys. Lett. 86, 151122 (2005), Fig. 2, 2.975 µm core in four media", () => {
  // doi 10.1063/1.1904716. Figure, nm. Printed: core index 1.454, period 524.58 nm, radius 2.975 µm (3.0 by microscope).
  near(etchedBragg(1.378, 2.975), 1515.45, 0.2, "isopropyl alcohol");
  near(etchedBragg(1.359, 2.975), 1515.2, 0.2, "ethanol");
  near(etchedBragg(1.326, 2.975), 1514.67, 0.25, "methanol");
  near(etchedBragg(1, 2.975), 1513.1, 0.6, "air, relative index difference 26 %");
});

test("etched fibre sensitivity: Liang et al. (2005), 71.2 nm per unit index measured, 12 % below that here", () => {
  // 1.475 µm core in water and alcohol, 90 % of the path etched, λ_R = 1519.868 nm. The calculator uses the weak-guidance
  // equation and warns at this index difference (8 %); the full vector (HE11) equation gives 71.9 nm.
  const nEff = (claddingIndex: number) =>
    run("/fiber-optics/fiber-characterization", { wavelength: 1519.868, coreIndex: 1.454, claddingIndex, coreRadius: 1.475 }).nEff;
  const slope = (0.9 * 1519.868 * (nEff(1.33476) - nEff(1.33324))) / (1.33476 - 1.33324) / nEff(1.33324);
  near(slope, 62.5, 0.3, "nm per unit index");
  near(nEff(1.33324), 1.42021, 0.002, "effective index");
});

test("fibre dispersion: Peral et al., J. Lightwave Technol. 16, 1874 (1998), Fig. 2, −20 ps²/km at 1.54 µm", () => {
  // doi 10.1109/50.721075. Standard fibre; −20 is printed and fits the response measured after 50.5 km. The calculator's
  // default fibre uses the steepest slope G.652 allows, 0.092 ps/(nm²·km), so it is on the high side.
  near(run("/fiber-optics/chromatic-dispersion", { wavelength: 1540 }).beta2, -20, 1.3, "ps²/km");
});

test("KTP poling period: Pu et al., Appl. Phys. Lett. 91, 131120 (2007), 46.1 µm used, 45.0 µm here", () => {
  // doi 10.1063/1.2790825. 792 nm along y into about 1584 nm along z and y. Kato and Takaoka's indices give a period 2.5 %
  // short, which is an error of 0.0009 in the index sum. The crystal temperature is not printed.
  const pump = biaxialIndices("ktp", 792e-9), out = biaxialIndices("ktp", 1584e-9);
  assert.ok(pump && out);
  const r = run("/wave-optics/difference-frequency", {
    lambdaPump: 792, lambdaSignal: 1584, nPump: pump.ny, nSignal: out.nz, nIdler: out.ny,
  });
  near(r.qpmPeriod, 46.1, 1.2, "µm");
});

test("mirror loss: Böhm et al., Appl. Phys. Lett. 89, 223101 (2006), 99.6 ± 0.1 % measured, 99.8 % by design", () => {
  // doi 10.1063/1.2393000. 16 layers of titania and silica on silicon, 2.4 µm, 1064 nm. The indices are not printed: 2.3 and
  // 1.45 are assumed, and they give the printed thickness. The calculator has no loss, so it is an upper limit.
  const nH = 2.3, nL = 1.45;
  near((8 * 1.064 * (1 / nH + 1 / nL)) / 4, 2.4, 0.05, "thickness, µm");
  const r = run("/thin-film/dielectric-high-reflector", { nH, nL, nSub: 3.55, nInc: 1, designWl: 1064, pairs: 8 }).reflectance;
  near(r, 99.8, 0.05, "design reflectance, %");
  assert.ok(r > 99.7, "above the measured range");
});

test("Fresnel rhomb: Hanot et al., Proc. SPIE 6693, 66931L (2007), 88.8 ± 1.5° measured with ZnSe at 632.8 nm", () => {
  // doi 10.1117/12.758405. n = 2.59715, two reflections. Printed theory: about 91.5° at 65°. The rhomb was tilted by about
  // 1° during the measurement; with the tilt they expect 90.2 ± 0.5°.
  const twice = (thetaIDeg: number) => 2 * run("/polarization/fresnel-polarization", { n1: 2.59715, n2: 1, k2: 0, thetaIDeg }).delta;
  near(twice(65), 91.54, 0.01, "at 65°");
  near(twice(66), 88.8, 1.5, "at 66°");
});

test("InGaAs cut-off: Seshadri et al., Proc. SPIE 6276, 62760S (2006), 100 nm shorter at 140 K", () => {
  // doi 10.1117/12.673252. Printed: about 1.7 µm at room temperature and 1.6 µm at 140 K, 0.6 nm/K or 0.28 meV/K.
  const at = (temperature: number) => run("/materials/semiconductor-bandgap", { temperature });
  const warm = at(295), cold = at(140);
  near(warm.edgeInGaAs, 1700, 50, "room temperature, nm");
  near(warm.edgeInGaAs - cold.edgeInGaAs, 100, 10, "shift, nm");
  near((1000 * (cold.egInGaAs - warm.egInGaAs)) / 155, 0.28, 0.05, "meV/K");
});

test("read-noise averaging: Kulas et al., Proc. SPIE 8453 (2012), Table 1, 1/√N holds to about 16 reads", () => {
  // doi 10.1117/12.925208. Mean of their two data sets, e⁻. Beyond 16 reads their detector's 1/f noise takes over: at 64 reads
  // 3.35 e⁻ against 2.16 from 1/√N, which is also their "theoretical" column.
  const single = 17.25;
  const averaged = (numFrames: number) => {
    const r = run("/imaging/signal-to-noise", { numFrames, readNoise: single });
    return (single * r.snr) / r.snrAveraged;
  };
  for (const [reads, noise, tol] of [[4, 8.85, 0.03], [8, 6.5, 0.07], [16, 4.9, 0.13]]) {
    near(averaged(reads) / noise, 1, tol, `${reads} reads`);
  }
  near(averaged(64) / 3.35, 0.64, 0.01, "64 reads");
});

test("self-focusing: Giuliano et al., Appl. Phys. Lett. 21, 58 (1972), Table I, 0.51 to 1.23 MW in sapphire", () => {
  // doi 10.1063/1.1654278. Ruby laser, 20 ns, circular beams of 14, 37 and 100 µm (1/e). The authors put the lower thresholds
  // of the small beams down to electrostriction, which the electronic n₂ of the calculator leaves out: compare the largest.
  const medium = kerrValuesAt(KERR_MEDIA.sapphire, 694.3e-9);
  const r = run("/wave-optics/filamentation", { wavelength: 694.3, n2: medium.n2 * 1e20, n0: medium.n0 });
  near(r.criticalPower, 1.23, 0.1, "MW, 100 µm beam");
});

// Second set of ten. Papers from the open archive of the California Institute of Technology.

test("Raman threshold: AuYeung and Yariv, IEEE J. Quantum Electron. 14, 347 (1978), 70 W measured in 175 m of silica fibre", () => {
  // p. 351: 4.58·10⁻⁷ cm², 4 dB/km, 0.92·10⁻¹¹ cm/W, pumped at 1.06 µm, Stokes light at 1.12 µm. Their own theory gives 58 W.
  // Smith's formula gives 49 W for a kept polarization and 99 W for a scrambled one, with the measurement between them.
  const r = run("/fiber-optics/srs-threshold", { wavelength: 1060, fiberLength: 0.175, effectiveArea: 45.8, loss: 4, ramanGain: 9.2e-14 });
  near(r.thresholdCopolarized, 49.3, 0.1, "W, kept polarization");
  near(r.thresholdStandard, 98.6, 0.1, "W, scrambled");
  assert.ok(r.thresholdCopolarized < 70 && 70 < r.thresholdStandard, "70 W lies between");
  near(r.stokesWavelength / 1000, 1.12, 0.01, "Stokes line, µm");
});

test("Brillouin threshold: White et al., Opt. Express 20, 15872 (2012), 20 mW measured in 6 km, 10.7 mW here (not counted as a comparison)", () => {
  // doi 10.1364/OE.20.015872. Mode field 8 µm, laser about 30 MHz wide, gain bandwidth 39 MHz measured. The fibre loss is not
  // printed; 0.2 dB/km is assumed. The calculator's default gain is 5·10⁻¹¹ m/W. They fit 5·10⁻¹² to the threshold and quote a
  // separate measurement three times that; with 1.5·10⁻¹¹ the calculator is 1.8 times too high instead.
  const threshold = (brillouinGain: number) => run("/fiber-optics/sbs-threshold", {
    wavelength: 1550, fiberLength: 6, effectiveArea: Math.PI * 16, loss: 0.2, brillouinGain, brillouinBandwidth: 39, laserLinewidth: 30,
  }).thresholdStandard;
  near(threshold(5e-11), 10.7, 0.05, "mW, default gain");
  near(threshold(1.5e-11), 35.6, 0.1, "mW, their separate gain");
  near(threshold(2.7e-11), 20, 0.3, "mW, the gain that gives the measured threshold");
});

test("Brillouin shift: Li et al., Optica 4, 346 (2017), 10.872 GHz between Stokes lines in a silica disk, 11.15 GHz here", () => {
  // doi 10.1364/OPTICA.4.000346. Pumped near 1.55 µm. The calculator uses the sound speed of bulk fused silica: 2.6 % high.
  const r = run("/materials/brillouin-scattering", { wavelength: 1550 });
  near(r.brillouinShift, 11.15, 0.005, "GHz");
  near(r.brillouinShift / 10.872, 1.026, 0.001, "calculated/measured");
});

test("sapphire half-wave plate: Bryan et al., Proc. SPIE 7741 (2010), Table 1, 3.05 mm built for 145 GHz", () => {
  // doi 10.1117/12.857837. The index differences are measured: 0.335 at room temperature and 0.317 at 5 K. The wavelength,
  // 2.07 mm, is above the calculator's range, so it is entered a thousand times smaller; the thickness then reads in mm.
  const thickness = (birefringence: number) => run("/polarization/waveplate-thickness", {
    crystal: "custom", birefringence, wavelengthNm: 299792.458 / 145, customRetardance: 0.5, order: 0,
  }).zeroOrderThickness;
  near(thickness(0.335), 3.05, 0.04, "mm, room temperature");
  near(thickness(0.317), 3.26, 0.005, "mm for 145 GHz at 5 K");
});

test("liquid crystal beam deflector: Wang et al., Proc. SPIE 3468 (1998), 3.6° and 7.2° from periods of 10 and 5 µm", () => {
  // doi 10.1117/12.330436. 632.8 nm. Their gratings are smooth prisms, so only the angle compares, not the efficiency.
  const angle = (periodUm: number) => run("/spatial-light-modulators/lcos-beam-steering", { wavelength: 632.8, pitch: periodUm / 2, period: 2 }).angle;
  near(angle(10), 3.6, 0.05, "10 µm");
  near(angle(5), 7.2, 0.1, "5 µm");
});

test("mode cleaner waist: Akutsu et al., Prog. Theor. Exp. Phys. 2023, 023F01, 2.3887 mm in a ring of 53.3 m", () => {
  // doi 10.1093/ptep/ptac166. Measured mode spacing 5.624357 MHz, which gives half the round trip, 26.65 m; flat and 37.3 m mirrors, 1064 nm.
  const tubeLength = 299792458e3 / (2 * 5.624357e6);
  const r = run("/wave-optics/gas-laser-resonator", { tubeLength, wavelength: 1064, R1: 0, R2: 37300 });
  near(r.waist / 1000, 2.3887, 0.0001, "mm");
  near(r.waistPosition, 0, 1e-9, "at the flat mirrors");
});

test("photomultiplier noise: Tagg et al., Nucl. Instrum. Methods A 539, 668 (2005), 1.18 measured and with its own first stage", () => {
  // doi 10.1016/j.nima.2004.11.003. 12 stages, mean gain 0.8·10⁶. The single-electron peak is 43 ± 6 % wide (rms), so
  // F = 1 + 0.43² = 1.18 (1.14 to 1.24). Equal stages of that gain have δ = 3.1 and give 1.48. The divider is 3:2:2:1:…:1:2:5,
  // three times the voltage on the first stage. The gain rises by 1.5 %/V near 813 V, the mean operating voltage: 12.2 %
  // per 1 % for 12 stages, so δ is in proportion to the voltage and δ₁ = 3δ. Their ε = 5.4 is this width again, not δ₁.
  const r = run("/detectors/pmt", { numDynodes: 12, secondaryEmission: 0.8e6 ** (1 / 12) });
  near(r.gain, 0.8e6, 1, "gain");
  near(r.excessNoise, 1.475, 0.005, "equal stages");
  near((0.015 * 812.7) / 12, 1, 0.02, "power of the voltage per stage");
  const delta = (0.8e6 / 3) ** (1 / 12);
  const own = run("/detectors/pmt", { numDynodes: 12, secondaryEmission: delta, firstStage: "own", firstEmission: 3 * delta });
  near(own.gain, 0.8e6, 1, "gain");
  near(own.excessNoise, 1 + 0.43 ** 2, 0.005, "first stage with three times the voltage");
});

test("CCD output node: Chandler et al., Proc. SPIE 1242 (1990), Eq. 5, 89 µm² of gate for 500,000 electrons", () => {
  // doi 10.1117/12.19457. 0.15 fF/µm². 7 V less the 1 V that the charge itself moves the gate leaves 6 V.
  const r = run("/detectors/well-capacity", { wellCapacity: 500000, voltageSwing: 7 - 500000 * 2e-6 });
  near(r.capacitance / 0.15, 89, 0.5, "µm²");
});

test("two-layer coating on silicon: Defrance et al., Appl. Opt. 57, 5196 (2018), Table 1, 216 and 122 µm at 250 GHz", () => {
  // doi 10.1364/AO.57.005196. Indices 1.39 and 2.46 on 3.42. The wavelength, 1.2 mm, is entered a thousand times smaller; the
  // layers then read in µm. Their limit for one side is −26 dB; the measured wafer, coated on both sides, stays below −20 dB.
  const r = run("/thin-film/double-layer-ar", { n1: 1.39, n2: 2.46, nSub: 3.42, designWl: 299792.458 / 250 });
  near(r.d1, 216, 0.5, "outer layer, µm");
  near(r.d2, 122, 0.5, "inner layer, µm");
  assert.ok(r.reflectance < 100 * 10 ** -2.6, `below −26 dB at the centre: ${r.reflectance} %`);
});

test("fused silica with temperature: Peterson and Yariv, Appl. Opt. 5, 985 (1966), 11 ± 2 fringes for 33 °C", () => {
  // doi 10.1364/AO.5.000985. Etalon of 1.1 cm, n = 1.457, 632.8 nm, expansion 0.6·10⁻⁶/K as printed. dn/dT is read back from
  // the calculator's thermal lens. Their own figure, 12.4, used a dn/dT of 10.2·10⁻⁶/K; the calculator has 8.86.
  const power = 1, area = 100e-6;
  const lens = run("/materials/thermal-conductivity-optics", { k: 1.38, power, area: area * 1e6 }).focalLength;
  const dndT = (2 * 1.38 * area) / (power * lens);
  const fringes = ((2 * 0.011) / 632.8e-9) * (dndT + 1.457 * 0.6e-6) * 33;
  near(fringes, 11.2, 0.1, "fringes");
  near(fringes, 11, 2, "measured");
});

// Third set: laser safety and laser damage. The published limits below are for the stated case only; agreement with them is
// a check of the calculation, not a clearance for any use.

test("lidar hazard distance: Di Girolamo et al., Sensors 23, 8262 (2023), 240, 85 and 20 m for 10, 1 and 0.1 s", () => {
  // doi 10.3390/s23198262. 355 nm, 250 µJ at 20 kHz (5 W), 8 mm and 0.3 mrad full angle, limit 5600 t^0.25 J/m² (IEC 60825-1).
  // Their distances follow from 4P/(πd²) with the beam growing as a + rφ, so a and φ are 1/e values; the page takes 1/e² ones and
  // grows the beam as √(a² + (rφ)²), which gives 265, 109 and 39 m. The beam diameters at the limit agree.
  for (const [exposureTime, printed, here] of [[10, 240, 265], [1, 85, 109.1], [0.1, 20, 39.1]]) {
    const r = run("/laser-safety/lidar-safety", {
      pulseEnergy: 250, repRate: 20, wavelength: 355, beamDia: 8 * Math.SQRT2, divergence: 0.3 * Math.SQRT2, exposureTime,
    });
    near(r.nohdStationary, here, 0.1, `${exposureTime} s, m`);
    near(Math.hypot(8, 0.3 * r.nohdStationary), 8 + 0.3 * printed, 0.3, `${exposureTime} s, beam at the limit, mm`);
  }
});

test("light on the retina: Ostrin and Schill, Ophthalmic Physiol. Opt. 44, 241 (2024), a 25.5 µm image", () => {
  // doi 10.1111/opo.13272. 654 nm. Image area 5.11·10⁻⁶ cm²; 1.17 mW/cm² at the cornea is 7.2 W/cm² behind a 2 mm pupil and
  // 88.2 W/cm² behind 7 mm. A wide beam makes the irradiance even over the pupil, as they assume.
  const gain = (pupil: number) => {
    const r = run("/laser-safety/retinal-hazard", { wavelength: 654, power: 10, beamDiam: 1000, pupil, exposureTime: 10 });
    near((Math.PI / 4) * (r.imageDiameter * 1e-4) ** 2, 5.11e-6, 0.005e-6, "image area, cm²");
    return r.retinalIrradiance / r.cornealIrradiance;
  };
  near(1.17e-3 * gain(2), 7.2, 0.05, "W/cm², 2 mm pupil");
  near(1.17e-3 * gain(7), 88.2, 0.1, "W/cm², 7 mm pupil");
});

test("Class 1 limits: Ostrin and Schill 2024, 0.385 mW at 654 nm; Vollmerhausen 2013, 1.38 mW at 975 nm", () => {
  // doi 10.1111/opo.13272 (1 mW/cm² over 0.385 cm², ANSI Z136.1; their 0.2 mW beam is Class 1) and 10.1155/2013/604538
  // (IEC 60825-1: 3.9·10⁻⁴ · 10^(0.002(975 − 700)) W; per pulse 28 µJ in 2.5 ms and 5.7 µJ in 0.3 ms).
  const red = run("/laser-safety/classification", { power: 0.2, wavelength: 654, beamDia: 7 });
  near(red.class1Max, 0.385, 0.0005, "mW, 654 nm");
  assert.equal(red.classRank, 1);
  near(run("/laser-safety/classification", { power: 1, wavelength: 975, beamDia: 0.5 }).class1Max, 1.38, 0.02, "mW, 975 nm");
  const energy = (emissionDuration: number) => run("/laser-safety/ael-limits", { wavelength: 975, emissionDuration }).energy1 * 1e6;
  near(energy(2.5e-3), 28, 0.6, "µJ, 2.5 ms");
  near(energy(0.3e-3), 5.7, 0.1, "µJ, 0.3 ms");
});

test("three lines at once: Strzelecki et al., Health Phys. 2017, Class 3R limits at 532, 808 and 1064 nm for 0.25 s", () => {
  // doi 10.1097/HP.0000000000000714. 5 mW, 2.03 mJ and 6.36 mJ; a fifth of each is the limit for the eye. Each line at its own
  // limit uses one share, so the three together must give 3. The infrared limits here are 1 and 4 % lower.
  const lines: [number, number][] = [[532, 5e-3 / 5], [808, 2.03e-3 / 0.25 / 5], [1064, 6.36e-3 / 0.25 / 5]];
  const r = multipleWavelengthExposure(lines.map(([nm, P]) => ({ lambda: nm * 1e-9, P })), 2e-3, 0.25);
  r.lines.forEach((l, i) => near(l.sites.retina, 1, 0.045, `${lines[i][0]} nm`));
  near(r.sites.retina, 3, 0.08, "sum of the shares");
});

test("wide sources and safe times: Schwarz et al., Biomed. Opt. Express 7, 5148 (2016), Table 3 and Eq. 8", () => {
  // doi 10.1364/BOE.7.005148, ANSI Z136.1-2014. A source of 38.4 × 34.9 mrad has C_E = 24.44, and 6.33 mW for 300 s at 796 nm.
  // Their limit falls as t^−0.25 at every time, for an eye held still. The page's does so up to T₂ (22.7 s here) and then stays
  // level, for an eye that moves normally: the same 14.8 mW at 10 s, but 12.1 mW at 300 s.
  const wide = (exposureTime: number) => run("/laser-safety/extended-source", { wavelength: 796, alpha: (38.4 + 34.9) / 2, exposureTime });
  near(wide(10).ce, 24.44, 0.01, "C_E");
  near(1000 * wide(10).extendedPower, 6.33 * (300 / 10) ** 0.25, 0.02, "mW, 10 s");
  near((1000 * wide(300).extendedPower) / 6.33, 1.905, 0.005, "here/printed, 300 s");
  // A still 730 nm beam: 1 mW is within the limit for 0.4 s, 0.5 mW for about 6 s.
  const time = (power: number) => run("/laser-safety/exposure-duration", { wavelength: 730, power, beamDiameter: 0.5 }).maxTime;
  near(time(1), 0.4, 0.005, "s at 1 mW");
  near(time(0.5), 6, 0.5, "s at 0.5 mW");
});

test("picosecond pulse train: Ramírez-Ramírez et al., Biomed. Opt. Express 17, 5623 (2026), 2 µJ/cm² per pulse; 376 µW for an eye held still", () => {
  // doi 10.1364/BOE.614093, ANSI Z136.1-2014. 1064 nm, 100 ps, 100 MHz, 7200 s, 7 mm pupil (0.385 cm²). They halve the single-pulse
  // limit for a special case the page does not have. The average limit is 9·10⁻³ t^0.75 J/cm² over the full 7200 s; the page
  // stops that at 10 s, for normal eye movement, and gives 1.92 mW.
  const inputs = { pulseEnergy: 2e-6, pulseWidth: 1e5, wavelength: 1064, beamDia: 2 };
  const one = run("/laser-safety/ultrafast-laser-safety", { ...inputs, repRate: 0, exposureTime: 10 });
  near(one.maxPulseEnergy / 0.385, 2, 0.005, "µJ/cm²");
  const average = (exposureTime: number) => 1e8 * run("/laser-safety/ultrafast-laser-safety", { ...inputs, repRate: 100, exposureTime }).maxPulseEnergy;
  near(average(9.99), (9e-3 * 9.99 ** 0.75 * 0.385 * 1e6) / 9.99, 30, "µW, just under 10 s");
  near(average(7200) / 376, 5.12, 0.01, "here/printed, 7200 s");
});

test("damage threshold with pulse duration: silicon measured from 26 to 500 ns; a coating converted from 7 to 3 ns", () => {
  // Li et al., Micromachines 14, 119 (2023), doi 10.3390/mi14010119: ablation from 5.63 J/cm² at 26 ns to 24.84 J/cm² at 500 ns, near infrared.
  // The page's √τ law gives 24.69. The melting threshold of the same wafers stops rising at 200 ns, which √τ does not follow.
  const silicon = run("/materials/damage-threshold", { fRef: 5.63, tauRef: 26, tau: 500, exponent: 0.5 }).lidt;
  near(silicon, 24.84, 0.2, "J/cm², silicon");
  // Shen et al., Micromachines 16, 1191 (2025), doi 10.3390/mi16111191: 43.21 J/cm² at 7 ns becomes 32.12 J/cm² at 3 ns with an exponent of 0.35.
  near(run("/materials/damage-threshold", { fRef: 43.21, tauRef: 7, tau: 3, exponent: 0.35 }).lidt, 32.12, 0.005, "J/cm², coating");
});

test("diamond window: Shi et al., Materials 14, 7435 (2021), 71 % measured from 8 to 12 µm at 298 K", () => {
  // doi 10.3390/ma14237435. A bulk crystal grown from vapour, uncoated; both faces reflect.
  for (const wavelength of [8000, 10000, 12000]) near(run("/materials/diamond-optics", { wavelength }).transmission, 71, 0.6, `${wavelength} nm, %`);
});

test("cut-off time for a laser show: EU guide to Directive 2006/25/EC (2011), section D.2, 0.38 µs at 500 mW", () => {
  // Non-binding guide, European Commission. 500 mW through 7 mm is 13,000 W/m²; the limit of 5·10⁻³ J/m² (1 ns to 18 µs) is reached
  // after 0.38 µs. The page uses the ICNIRP 2013 limit, 2·10⁻³ J/m², so its time is 2.5 times shorter for the same light in the eye.
  const r = run("/laser-safety/interlock-design", { laserPower: 500, wavelength: 532, beamDiam: 7 });
  const throughPupil = 1 - Math.exp(-2); // a Gaussian beam of 7 mm (1/e²) behind 7 mm; the guide counts all of it
  near(r.tMax * throughPupil * (5 / 2) * 1e6, 0.38, 0.006, "µs with the limit of the guide");
  near(r.tMax * 1e6, 0.178, 0.0005, "µs");
});

test("fibre loop mirror: Lee et al., Meas. Sci. Technol. 24, 065101 (2013), a comb of 4.5 nm measured", () => {
  // doi 10.1088/0957-0233/24/6/065101. 1.4 m of polarization-maintaining fibre, birefringence 3.8·10⁻⁴, near 1540 nm.
  const r = run("/fiber-optics/fiber-loop-mirror", { wavelength: 1540, fiberLength: 1.4, birefringence: 3.8e-4 });
  near(r.combPeriod, 4.5, 0.05, "nm");
});

test("beat length: Wu et al., Sensors 20, 4772 (2020), 4.74 mm from two Bragg peaks at 1549.62 and 1549.27 nm", () => {
  // doi 10.3390/s20174772. Grating period 535.10 nm, so the measured birefringence is 0.35/(2·535.10) = 3.27·10⁻⁴.
  const B = (1549.62 - 1549.27) / (2 * 535.1);
  near(B * 1e4, 3.27, 0.005, "birefringence, 10⁻⁴");
  const wavelength = (1549.62 + 1549.27) / 2;
  near(run("/fiber-optics/polarization-maintaining", { birefringence: B * 1e4, wavelength }).beatLength, 4.74, 0.005, "mm");
  near(run("/fiber-optics/birefringence-fiber", { ellipticity: 1, stressB: B * 1e4, wavelength }).beatLength, 4.74, 0.005, "mm");
});

test("fibre gyroscope: Jaroszewicz et al., Sensors 19, 2699 (2019), measured noise against shot and source noise (not counted as a comparison)", () => {
  // doi 10.3390/s19122699, Table 1 (optical table): 8.66·10⁻⁸ and 2.45·10⁻⁸ rad/√s with 5 km of fibre in a loop of 0.1075 m radius,
  // 1313.1 nm, 37.9 nm wide, 10 mW, losses of 24.68 and 19.02 dB.
  const arw = (losses: number, sourceNoise: string) => (run("/fiber-optics/fiber-gyroscope", {
    coilDiameter: 215, fiberLength: 5000, wavelength: 1313.1, sourcePower: 10, losses, sourceNoise, sourceWidth: 37.9,
  }).arw * Math.PI) / 180 / 60;
  near(8.66e-8 / arw(24.68, "shot"), 22.3, 0.1, "measured/shot noise, first unit");
  near(2.45e-8 / arw(19.02, "shot"), 12.1, 0.1, "measured/shot noise, second unit");
  near(8.66e-8 / arw(24.68, "broadband"), 5.24, 0.01, "measured/calculated with source noise, first unit");
  near(2.45e-8 / arw(19.02, "broadband"), 1.52, 0.01, "measured/calculated with source noise, second unit");
});

test("source noise of a fibre gyroscope: Miranda et al., Sensors 23, 4442 (2023), Table 2, 8.09 µ°/√h; 8.28 here", () => {
  // doi 10.3390/s23094442. 4920 m on a radius of 115 mm, 1544 nm, 52 nm wide, a sine of depth 2.53; the paper's measured factor of 0.15
  // for the noise left after an amplifier. 8.5 ± 0.2 measured with all noise, of which the source is by far the largest part.
  const gyro = (inputs: Record<string, number>) => {
    const r = run("/fiber-optics/fiber-gyroscope", {
      coilDiameter: 230, fiberLength: 4920, wavelength: 1544, sourceNoise: "broadband", sourceWidth: 52, modulation: "sine", ...inputs,
    });
    return r.arw * (r.sourcePhaseNoise / r.phaseNoise) * 1e6;
  };
  near(gyro({ sineDepth: 2.53, sourceNoiseLeft: 0.15 }), 8.28, 0.01, "µ°/√h from the source");
  // Table 1: a depth of 2.70 gives the least noise.
  const best = gyro({ sineDepth: 2.7 });
  assert.ok(best < gyro({ sineDepth: 2.67 }) && best < gyro({ sineDepth: 2.73 }));
});

test("FRAP in cells: Kang et al., Traffic 13, 1589 (2012), Table 4: the nominal radius gives 4 to 24 times too little", () => {
  // doi 10.1111/tra.12008. Bleached radius set to 1.1 µm; the spot had spread to r_e by the first image. D is from a full fit.
  const cells = [
    { name: "CTxB", re: 2.7, tauHalf: 4.1, D: 0.26, nominal: 3.9, spread: 1.53 },
    { name: "DiIC16", re: 3.0, tauHalf: 0.43, D: 2.7, nominal: 4.3, spread: 1.73 },
    { name: "EGFP", re: 7.1, tauHalf: 0.16, D: 41.3, nominal: 24.4, spread: 1.71 },
  ];
  for (const { name, re, tauHalf, D, nominal, spread } of cells) {
    const page = (w0: number) => run("/imaging/frap", { w0, tauHalf }).diffusionCoefficient;
    near(D / page(1.1), nominal, 0.1, `${name}, measured/calculated, nominal radius`);
    near(page(re) / D, spread, 0.02, `${name}, calculated/measured, spread radius`);
    const confocal = run("/imaging/frap", { model: "spread", w0: 1.1, spreadRadius: re, tauHalf }).diffusionCoefficient;
    near(confocal / D, 1, 0.11, `${name}, confocal model/fit`);
  }
});

test("evanescent depth: Fish, Curr. Protoc. 2, e517 (2022), 82.78 and 107.72 nm calculated; beads show twice the depth (not counted as a comparison)", () => {
  // doi 10.1002/cpz1.517. 68.1°, indices 1.52 and 1.33, 488 and 635 nm. At 68.2° beads of 1 µm gave 164 nm against 82.3 nm calculated.
  const depth = (wavelength: number, theta: number) => run("/imaging/tirf", { na: 1.45, n1: 1.52, n2: 1.33, wavelength, theta }).depth;
  near(depth(488, 68.1), 82.78, 0.005, "nm, 488 nm");
  near(depth(635, 68.1), 107.72, 0.01, "nm, 635 nm");
  near(164 / depth(488, 68.2), 2, 0.02, "measured/calculated");
});

test("light sheet: Panier et al., Front. Neural Circuits 7, 65 (2013), 2.3 µm at the waist and 7 µm at 80 µm from it (not counted as a comparison)", () => {
  // doi 10.3389/fncir.2013.00065. Measured on beads in agarose gel (index of water), 488 nm. The aperture is set to give the 2.3 µm.
  const r = run("/imaging/light-sheet", { naIll: 0.0795, wavelength: 488, n: 1.33 });
  near(r.sheetFwhm, 2.3, 0.005, "µm at the waist");
  near(r.sheetFwhm * Math.hypot(1, 80 / r.rayleighRange), 6.1, 0.05, "µm at 80 µm; 7 measured");
});

test("silicon at 633 nm: Geist et al., J. Res. NIST 95, 549 (1990), k = 0.01564 and 3105 ± 62 per cm from one transmission measurement", () => {
  // doi 10.6028/jres.095.043. The index only enters away from normal incidence.
  near(run("/spectroscopy/penetration-depth", { wavelengthNm: 633, refractiveIndexN: 3.88, extinctionCoeffK: 0.01564 }).alpha, 3105, 0.5, "per cm");
});

test("three-photon spot: two microscopes at 1300 nm measure an axial width 1.36 and 1.39 times the calculated one (not counted as a comparison)", () => {
  // doi 10.1038/s41467-018-08179-6: effective aperture 1.02, 20 beads of 100 nm: 0.45 ± 0.05 µm and 1.9 ± 0.2 µm.
  const beads = run("/imaging/three-photon-microscopy", { wavelength: 1300, na: 1.02 });
  near(450 / beads.lateral3, 1.13, 0.005, "measured/calculated, lateral");
  near(1.9 / beads.axial3, 1.36, 0.005, "measured/calculated, axial");
  // doi 10.1364/OL.43.001914: aperture 1.05, back aperture overfilled: about 1.8 µm.
  near(1.8 / run("/imaging/three-photon-microscopy", { wavelength: 1300, na: 1.05 }).axial3, 1.39, 0.005, "measured/calculated, axial, 1.05");
});

test("Bragg grating sensor at 1550 nm: 11.9 (± 5 %) and about 10 pm/K measured, 9.56 here; 1.21 pm/µε calculated, 1.24 here (not counted as a comparison)", () => {
  // doi 10.3390/s17020251 (bare fibre in an oven to 250 °C, and the strain value) and doi 10.3390/s17020374 (in a metal jacket).
  const r = run("/fiber-optics/fiber-optic-sensor", { wavelength: 1550 });
  near(r.fbgTempSens, 9.56, 0.005, "pm/K");
  near(11.9 / r.fbgTempSens, 1.25, 0.01, "measured/calculated");
  near(r.fbgStrainSens, 1.21, 0.03, "pm/µε");
});

test("self-phase modulation: GeSbS waveguide, Sci. Rep. 6, 39234 (2016), 1.5π at about 83 W; 1.85π here (not counted as a comparison)", () => {
  // doi 10.1038/srep39234. 1.55 µm, 1.8 ps, n₂ = 3.71·10⁻¹⁸ m²/W, mode area 2.15 µm², "around 10 mm" long; the phase is read from the
  // number of peaks. The page's on-axis intensity 2P/(πw²) equals P/A for πw² = 2A. A Gaussian pulse has P₀ = 0.9394 E/τ.
  const phase = (peakW: number) => run("/wave-optics/self-phase-modulation", {
    wavelength: 1550, pulseEnergy: (peakW * 1.8e-12 / 0.9394) * 1e9, pulseDuration: 1800,
    beamWaist: Math.sqrt((2 * 2.15) / Math.PI), n2: 371, mediumLength: 10, n0: 2.17,
  }).peakPhase / Math.PI;
  near(phase(83), 1.85, 0.01, "π");
  // Three peaks at about 100 W: between 1.5π and 2.5π.
  near(phase(100), 2.23, 0.01, "π at 100 W");
});

test("multimode fibre end: Cancers 16, 3238 (2024), hazard distance 17.3 cm; 17.2 here", () => {
  // doi 10.3390/cancers16183238. 50 mW, 785 nm, aperture 0.22, 0.5 s, calculated with a program for IEC 60825-1 and -2. Its divergence of
  // 14.7° is that of a Gaussian whose 5 % edge is at the aperture, taken at 1/e: 2 asin(0.22/√ln 20) = 14.6°.
  // The core diameter is not printed; 100 µm hardly matters at this distance.
  const r = run("/laser-safety/fiber-laser-safety", {
    fiberType: "multi", power: 50, wavelength: 785, fiberCoreDia: 100, fiberLength: 0, na: 0.22, exposureTime: 0.5,
  });
  near((2 * Math.asin(0.22 / Math.sqrt(Math.log(20))) * 180) / Math.PI, 14.7, 0.1, "degrees");
  near(r.nohd * 100, 17.3, 0.1, "cm");
});

test("UV lidar: Sensors 23, 8262 (2023), 250 µJ at 20 kHz allowed from 240, 85 and 20 m for 10, 1 and 0.1 s; half of it here", () => {
  // doi 10.3390/s23198262. 355 nm, 12 ns, 8 mm beam, 0.3 mrad. The paper spreads the power evenly over the beam diameter; the page
  // takes the peak of a Gaussian beam of that 1/e² diameter, which is twice the mean, so it allows half the energy.
  const cases = [{ t: 10, range: 240, ratio: 1.99 }, { t: 1, range: 85, ratio: 2.02 }, { t: 0.1, range: 20, ratio: 2.05 }];
  for (const { t, range, ratio } of cases) {
    const r = run("/laser-safety/eye-safe-wavelength", { pulseEnergy: 0.25, pulseWidth: 12, prf: 20000, exposureTime: t, beamDiam: 8 + 0.3 * range });
    near(r.pulseOverMax355, ratio, 0.03, `pulse/limit, ${t} s`);
  }
});

test("dark current of a CMOS sensor: Sensors 23, 9109 (2023), 15.31 e⁻/s at 0 °C and 247.95 at 50 °C: it doubles every 12.4 K (not counted as a comparison)", () => {
  // doi 10.3390/s23229109. The page gives 8.3 K for generation current in silicon and 4.2 K for diffusion current. The paper's fits:
  // 0.11 per K (6.3 K) for diffusion, dominant when warm, and 0.017 per K (41 K) below 30 °C.
  const doubling = 50 / Math.log2(247.95 / 15.31);
  near(doubling, 12.4, 0.05, "K, measured");
  const r = run("/detectors/dark-current", { tempFactor: doubling, tempMin: 0, tempMax: 50 });
  near(r.ratio, 247.95 / 15.31, 0.01, "ratio");
  near(doubling / r.siGenTd, 1.5, 0.01, "measured/generation");
  near(Math.LN2 / 0.11 / r.siDiffTd, 1.52, 0.01, "measured/diffusion");
});

test("Bessel beam: Neurophotonics 10, 035002 (2023), core radius 1.28 µm; 1.25 here", () => {
  // doi 10.1117/1.NPh.10.3.035002. 800 nm; a 2.5° axicon of index 1.4533, a 200 mm lens, 2.78 times larger, then a 45 mm objective.
  const axicon = (2.5 * Math.PI) / 180;
  const ring = 200 * Math.tan(Math.asin(1.4533 * Math.sin(axicon)) - axicon) * 2.78;
  const r = run("/wave-optics/bessel-beam", { wavelength: 800, alpha: Math.asin(ring / 45) });
  near(r.coreRadius, 1.25, 0.01, "µm");
});

test("harmonic cutoff in argon: Sci. Adv. 8, eadd7482 (2022), about 129 eV at 360 TW/cm² and 1030 nm", () => {
  // doi 10.1126/sciadv.add7482.
  near(run("/wave-optics/attosecond-pulse", { wavelength: 1030, duration: 9, intensity: 3.6e14 }).cutoff, 129, 0.5, "eV");
});

test("expansion microscopy: 65 nm at 4 times, and 25.2 nm measured at 9.5 times (EMBO Rep. 19, e45836, 2018); 31.9 here (not counted as a comparison)", () => {
  // doi 10.15252/embr.201845836, membranes of 653 peroxisomes; antibodies of 10 to 15 nm. Its simulation with randomly turned
  // antibodies gives 22.8 nm. The page's label term is the full displacement, so it is the cautious one.
  // The paper does not print the resolution of its microscope; 250 nm is assumed.
  const at = (magnification: number) => run("/imaging/expansion-microscopy", { magnification, originalRes: 250, probeSize: 10, labelLinkerLen: 15 });
  near(at(9.5).opticalTerm, 26.3, 0.05, "nm without the label");
  near(at(9.5).effective, 31.9, 0.05, "nm");
  near(at(4).effective, 65, 0.5, "nm at 4 times; doi 10.1038/nmeth.3833 estimates 65");
});

test("laser uplink to a geostationary satellite: Sci. Rep. 14 (2024), −43.94 dBm calculated and −42.6 dBm measured; −44.03 here", () => {
  // doi 10.1038/s41598-024-59198-x, table 2. 50 W, 1064 nm, beam radius 15.6 mm, 38,367.8 km, 135 mm telescope. A Gaussian beam of
  // radius W has the on-axis gain of an even aperture 2√2 W wide. The printed terms add up to −43.94 dBm without the scintillation
  // margin and with the transmitter efficiency of −1.5 dB. The other losses (0.68, 5.16, 4.50 and 0.36 dB) are the paper's.
  const r = run("/free-space-comms/lasercom-link", {
    txPower: 46.99, txAperture: 2 * Math.SQRT2 * 1.56, rxAperture: 13.5, wavelength: 1064, range: 38367.8,
    txEfficiency: 10 ** -0.15, rxEfficiency: 1, pointingLoss: 0.68 + 5.16 + 4.5, atmosLoss: 0.36,
  });
  near(r.fspl, 293.13, 0.01, "dB path loss");
  near(r.rxGain, 112.01, 0.01, "dB receiver gain");
  near(r.txGain + 1.5, 102.38, 0.1, "dB transmitter gain");
  near(r.receivedPower, -43.94, 0.1, "dBm");
});

test("beam wander on the same uplink: Sci. Rep. 14 (2024), 8.4757 µrad costs 2.0726 dB; 2.067 here", () => {
  // doi 10.1038/s41598-024-59198-x, table 3. The paper prints the beam radius as 15.6 mm.
  const r = run("/free-space-comms/pointing-loss", { wavelength: 1064, txBeamWaist: 1.56, jitterRMS: 8.4757, misalign: 0, rxAperture: 13.5, range: 38367.8 });
  near(r.pointingLoss, 2.0726, 0.006, "dB");
});

test("fibre parametric amplifier: Laser Photonics Rev. 9, 50 (2015), 20 dB on-off gain; 22.1 here (not counted as a comparison)", () => {
  // doi 10.1002/lpor.201400087. 500 m, γ = 10.7 /(W·km), 0.7 dB/km, 28 dBm at the fibre input. The page's gain is net of the loss.
  const n2 = 2.6;
  const coreArea = (2 * Math.PI * n2 * 1e-20) / (1560e-9 * 10.7e-3) * 1e12;
  const r = run("/wave-optics/four-wave-mixing", {
    wavelengthPump: 1560, wavelengthSignal: 1570, pumpPower: 10 ** 2.8, n2, coreArea, fiberLength: 500, fiberLoss: 0.7,
  });
  near(r.nonlinearCoefficient, 10.7, 0.001, "1/(W·km)");
  near(10 * Math.log10(r.peakGain) + 0.7 * 0.5, 22.1, 0.1, "dB on-off");
});

test("tilted interference filter: Appl. Opt. 56, 3155 (2017), 403 nm at 11.5° and 396 nm at 27.3°", () => {
  // doi 10.1364/AO.56.003155. Centre 404.6 nm, effective index 2.223.
  const at = (angle: number) => run("/thin-film/angle-shift", { nFilm: 2.223, designWl: 404.6, angle }).effectiveWavelength;
  near(at(11.5), 403, 0.1, "nm");
  near(at(27.3), 396, 0.15, "nm");
});

test("tilted infrared filters: Pidgeon & Smith 1964, two filters near 15 µm measured at 12° to 36°", () => {
  // J. Opt. Soc. Am. 54, 1459, doi 10.1364/JOSA.54.001459. ZnS (2.2) and PbTe (5.1). Effective index 2.55 for filter (a) with the ZnS
  // spacer and 3.4 for filter (b) with the PbTe spacer, calculated from the layers with Eq. 20 and not fitted to the measurement.
  // Rise of the peak frequency in percent, read from Fig. 3 to about 0.02. "Near 15 µm" is all it says of the peak; the percentage does not depend on it.
  const shift = (nFilm: number, angle: number) =>
    100 * (15000 / run("/thin-film/angle-shift", { nFilm, designWl: 15000, angle }).effectiveWavelength - 1);
  // Filter (a): 7 % more shift here at 36°, the largest difference.
  for (const [angle, measured] of [[12, 0.37], [24, 1.23], [30, 1.90], [36, 2.59]]) near(shift(2.55, angle), measured, 0.19, `% (a) at ${angle}°`);
  for (const [angle, measured] of [[12, 0.21], [18, 0.42], [24, 0.70], [30, 1.10], [36, 1.58]]) near(shift(3.4, angle), measured, 0.06, `% (b) at ${angle}°`);
  near(shift(2.55, 36), 2.77, 0.005, "% (a) at 36°, here");
  near(shift(3.4, 36), 1.53, 0.005, "% (b) at 36°, here");
});

test("grating spectrometer: Sci. Rep. 9 (2019), mercury lines measured 0.034 to 0.035 nm wide on 11 µm pixels", () => {
  // doi 10.1038/s41598-019-46792-7. 1800 lines/mm, 500 mm, 11 µm pixels, 10 µm slit, 18° between the beams (half is printed: 9°), and a
  // line must cover at least three pixels. The paper does not say which beam is nearer the normal: both cases are within 10 %.
  for (const gratingWL of [296.728, 312.567, 404.654]) {
    const mean = (Math.asin((gratingWL * 1.8e-3) / 2 / Math.cos(Math.PI / 20)) * 180) / Math.PI;
    for (const centralAngle of [mean + 9, mean - 9]) {
      const r = run("/spectroscopy/spectral-resolution", {
        grooveDensity: 1800, focalLength: 500, slitWidth: 10, gratingWL, centralAngle, pixelWidth: 11, pixelsPerLine: 3,
      });
      near(r.resolution, 0.0345, 0.0032, `width of the ${gratingWL} nm line, nm`);
      near(r.resolution, r.pixelLimit, 1e-12, "set by the pixels");
      near(r.pixelLimit / 3, 0.012, 0.0016, "nm per pixel; 0.012 printed");
    }
  }
});

test("two-photon spot: Opt. Express 18, 13720 (2010), 0.375 µm in theory, 0.55 × 0.58 µm and 1.9 µm deep measured", () => {
  // doi 10.1364/OE.18.013720. NA 0.8 in water, 800 nm, 200 nm beads. Both were measured through an acousto-optic lens, the
  // width with a laser spectrum 7 nm wide, the depth after correcting the lens's astigmatism.
  const r = run("/imaging/multiphoton-depth", { na: 0.8, wavelength: 800, n: 1.33 });
  near(r.lateral, 375, 0.5, "nm");
  near(0.565 / (r.lateral / 1000), 1.51, 0.01, "measured/ideal width");
  near(r.axial, 1.87, 0.01, "µm deep");
});

test("single dye molecules: J. Cell Biol. 222 (2023), 38 ± 1.7 nm at 34 photons and 20 ± 0.7 nm at about 100; 35 to 41 and 20 to 24 here (not counted as a comparison)", () => {
  // doi 10.1083/jcb.202110160, Fig. S2. Cy3 on glass, spot σ 123 nm, 55.1 nm pixels, background 0.035 and 0.038 photons per pixel. The
  // image intensifier has an excess noise factor of 1.2 to 1.4. It was fitted to these same measurements, so this is no independent check.
  const at = (photons: number, background: number, excessNoise: number) => run("/imaging/palm-storm", {
    wavelength: 570, na: (0.21 * 570) / 123, photons, background, pixelSize: 55.1, camera: "other", excessNoise, estimator: "ls",
  });
  near(at(34, 0.035, 1.2).psfSigma, 123, 0.01, "nm");
  near(at(34, 0.035, 1.2).sigmaLoc, 35.3, 0.1, "nm");
  near(at(34, 0.035, 1.4).sigmaLoc, 41.2, 0.1, "nm");
  near(at(100, 0.038, 1.2).sigmaLoc, 20.1, 0.1, "nm");
  near(at(100, 0.038, 1.4).sigmaLoc, 23.5, 0.1, "nm");
});

test("seven coupled cores: Sci. Rep. 11 (2021), fringes 13.9, 13.6 and 12.3 nm apart; 12.4, 12.0 and 11.0 here", () => {
  // doi 10.1038/s41598-021-97646-0. Indices 1.45 and 1.444, cores 9 µm wide, 11.86 µm apart; the light varies as cos(2√7 κL).
  // The paper approximates the mode parameter, U = 2.405 exp(−(1 − δ/2)/V); the page solves for it. With its U: 13.7, 13.4 and 12.2 nm.
  const kappa = (wavelength: number) => run("/fiber-optics/multi-core", { corePitch: 11.86, coreRadius: 4.5, coreIndex: 1.45, claddingIndex: 1.444, wavelength }).kappa;
  const slope = (kappa(1560) - kappa(1540)) / 20;
  const spacing = (length: number) => Math.PI / (Math.sqrt(7) * length * slope);
  near(spacing(0.093), 12.4, 0.05, "nm, 9.30 cm");
  near(spacing(0.0957), 12.0, 0.05, "nm, 9.57 cm");
  near(spacing(0.105), 11.0, 0.05, "nm, 10.5 cm");
});

test("range of a wavefront sensor: Light Sci. Appl. (2026), 0.0142 rad; 0.0100 here (not counted as a comparison)", () => {
  // doi 10.1038/s41377-026-02273-x. Lenslets 150 µm apart, sensor 5.28 mm behind them. The paper lets the centre of the spot
  // reach the edge of its cell; the page keeps the whole spot inside. The wavelength is not printed: 632.8 nm.
  const r = run("/imaging/shack-hartmann", { lensletPitchUm: 150, lensletFocalMm: 5.28, detectorPixelUm: 5.86, wavelengthNm: 632.8 });
  near(r.thetaMax, 9.99, 0.01, "mrad");
  near(r.thetaMax + r.spotDiameter / 2 / 5.28, 14.2, 0.01, "mrad to the centre of the spot");
});

test("silicon expansion: recommended values (Swenson 1983) 2.555 at 298 K and 3.453 at 450 K; 2.553 and 3.427 here", () => {
  // Quoted in Sensors 17, 1191 (2017), doi 10.3390/s17061191. NIST used 2.56 near 22.5 °C (doi 10.6028/jres.099.002).
  const r = run("/materials/thermal-expansion", { t0: 24.85, dT: 152 });
  near(r.siAlphaStart, 2.555, 0.005, "×10⁻⁶/K");
  near(r.siAlphaEnd, 3.453, 0.03, "×10⁻⁶/K");
});

test("class 1 limit and light on the retina: Ophthalmic Physiol. Opt. (2024), 0.385 mW through 7 mm, 25.5 µm image, 88.2 W/cm²", () => {
  // doi 10.1111/opo.13272, after ANSI Z136.1-2014. A device of 0.2 mW at 654 nm is class 1; one of 0.889 mW at 650 nm exceeds it.
  // The paper also applies a limit for looking into an instrument for longer than 100 s, which these pages do not have:
  // under it, three minutes of the 0.2 mW device is too long. Class 1 is no clearance for that.
  const enclosure = (laserPower: number, wavelength: number) =>
    run("/laser-safety/enclosure-class", { laserPower, wavelength, beamDia: 1, divergence: 0, apertureSize: 7, windowOD: 0 });
  near(enclosure(0.2, 654).class1Limit, 0.385, 0.0005, "mW");
  assert.equal(enclosure(0.2, 654).classRank, 1);
  assert.ok(enclosure(0.889, 650).classRank > 1);
  const eye = run("/laser-safety/corneal-vs-retinal", { wavelength: 654, exposureTime: 180, beamDiam: 1 });
  near(eye.retinaMaxPower, 0.385, 0.0005, "mW");
  near(eye.retinalImageDiameter, 25.5, 1e-9, "µm");
  near(1.17e-3 * eye.retinalGain, 88.2, 0.05, "W/cm² from 1.17 mW/cm² at a 7 mm pupil");
});

test("laboratory with 250 mW at 693 nm: Nebraska guide, pp. 7-10, 111.58 m and an optical density of 2.4", () => {
  // The guide's 1 mm and 1 mrad are 1/e values; the page takes 1/e².
  const r = run(`${SAFETY}research-lab-safety`, { power: 250, wavelength: 693, beamDia: Math.SQRT2, divergence: Math.SQRT2, exposureTime: 0.25 });
  near(r.nohd, 111.58, 0.2, "m");
  near(r.od, 2.4, 0.05, "OD");
});

test("third-harmonic images of a 150 nm gold bead: Biomed. Opt. Express (2024), 0.5 × 1.7 µm and 0.6 × 2.3 µm; 0.41 × 1.47 and 0.45 × 1.90 here (not counted as a comparison)", () => {
  // doi 10.1364/BOE.527357. 1300 nm in water, effective NA about 1.0 and 0.9. The bead's size is in the measured widths.
  const at = (na: number) => run("/imaging/third-harmonic-microscopy", { wavelength: 1300, na, refractiveIndex: 1.33 });
  near(at(1).thgLateral, 406, 0.5, "nm wide, NA 1.0");
  near(at(1).thgAxial, 1.467, 0.001, "µm deep, NA 1.0");
  near(at(0.9).thgLateral, 447, 0.5, "nm wide, NA 0.9");
  near(at(0.9).thgAxial, 1.895, 0.001, "µm deep, NA 0.9");
});

test("lensless hologram: Sensors 26, 2821 (2026), NA 0.0306, 676 µm of depth, 11.05 µm lines resolved; 10.3 µm here", () => {
  // doi 10.3390/s26092821. 632.8 nm, 3552 pixels of 2 µm, reconstructed at 116 mm. The next finer lines on the target are 9.84 µm wide.
  const r = run("/imaging/digital-holography", { wavelengthNm: 632.8, pixelSizeUm: 2, sensorWidth: 3552, propagationDistanceMm: 116 });
  near(r.na, 0.0306, 0.00005, "NA");
  near(r.depthOfFocus, 676, 1, "µm");
  near(r.resolution, 10.34, 0.005, "µm");
});

test("structured illumination: J. Vis. Exp. (2016), 100 nm beads 89 nm wide at 488 nm and 116 nm at 640 nm; 85 to 87 and 113 to 114 here", () => {
  // doi 10.3791/53988. NA 1.49, stripes 172 and 229 nm apart, finest possible at 488 nm 164 nm. The emission wavelengths are not
  // printed: 500 to 525 nm and 660 to 680 nm cover the usual dyes.
  const at = (wavelength: number, period: number, emission: number) =>
    run("/imaging/structured-illumination", { na: 1.49, wavelength, emission, pattern: (100 * wavelength) / (2 * 1.49) / period });
  near(run("/imaging/structured-illumination", { na: 1.49, wavelength: 488, pattern: 100 }).patternPeriod, 164, 0.5, "nm");
  near(at(488, 172, 500).simResolution, 84.9, 0.1, "nm");
  near(at(488, 172, 525).simResolution, 87.0, 0.1, "nm");
  near(at(640, 229, 660).simResolution, 112.6, 0.1, "nm");
  near(at(640, 229, 680).simResolution, 114.3, 0.1, "nm");
});

test("sharpness at the Nyquist frequency: Ultramicroscopy 109, 1126 (2009), 63.7 % for perfect pixels, 49 % with charge spreading", () => {
  // doi 10.1016/j.ultramic.2009.04.002. The paper's spread is a Gaussian exp(−r²/λ²), so σ = λ/√2; the page's Gaussian term
  // is used for it. λ in pixels, then 8.1 µm on 25 µm pixels.
  const at = (lambda: number) =>
    run("/detectors/modulation-transfer", { pixelPitch: 25, diffusionLength: 0, fillFactor: 1, opticalBlur: (25 * lambda) / Math.SQRT2 }).mtfNyquist;
  for (const [lambda, percent] of [[0, 63.7], [0.1, 62.1], [0.3, 51.0], [0.5, 34.4], [1, 5.4]]) near(at(lambda), percent, 0.06, `% at ${lambda}`);
  near(at(8.1 / 25), 49, 0.5, "%");
});

test("gold wire grid on sapphire at 3.5 µm: Nanoscale Adv. 5, 633 (2023), a measured ratio of 90; 32 here at the nominal size (not counted)", () => {
  // doi 10.1039/d2na00679k. Nominal strips 200 nm wide and 50 nm high every 400 nm; the real size isn't printed. Sapphire:
  // ordinary index 1.6953. The ratio is that sensitive to the strips: 20 nm wider and 20 nm higher gives the measured 90.
  const grid = { metal: "Au", wavelength: 3.5, wireSpacing: 0.4, stripWidth: 0.2, stripThickness: 0.05 };
  const at = (inputs: Record<string, number>) => { const r = run("/polarization/wire-grid", { ...grid, ...inputs }); return r.tPerp / r.tPar; };
  near(at({ substrateIndex: 1.6953 }), 31.6, 0.1, "sapphire, nominal strips");
  near(at({ substrateIndex: 1.6953, stripWidth: 0.22, stripThickness: 0.07 }), 90.1, 0.3, "strips 20 nm wider and higher");
  // The paper's own simulation is for gallium antimonide, n = 3.7: 17 at 3.5 µm and 29 at 4.5 µm, with about 65 % passed.
  near(at({ substrateIndex: 3.7 }), 11.5, 0.1, "gallium antimonide, 3.5 µm");
  near(at({ substrateIndex: 3.7, wavelength: 4.5 }), 18.3, 0.1, "gallium antimonide, 4.5 µm");
});

test("calcite beam displacer: Sci. Rep. 4, 4825 (2014), 3 mm in 28.165 mm at 800 nm; 2.99 mm here", () => {
  // doi 10.1038/srep04825. The cut is not printed; displacers are cut near the largest shift, which the page puts at 42°.
  const r = run("/polarization/double-refraction", { wavelength: 800, thickness: 28.165, axisAngle: 45 });
  near(r.separation, 2.995, 0.001, "mm");
  near(28.165 * Math.tan((r.maxWalkoff * Math.PI) / 180), 3.01, 0.005, "mm at most");
});

test("Glan-Taylor prism: Heliyon 8, e11754 (2022), the ordinary ray is blocked head-on and leaves at 86.92° when tilted 1.2°", () => {
  // doi 10.1016/j.heliyon.2022.e11754. Calcite at 795 nm, wedge 52° (the page takes the other angle, 38°), air gap.
  const r = run("/polarization/glans-prism", { wavelength: 795, cutAngleDeg: 90 - 52 });
  near(r.windowLower, -1.10, 0.005, "° of tilt where it starts to pass");
  const rad = Math.PI / 180;
  const exit = (tilt: number) =>
    Math.asin(Math.sin(38 * rad - Math.asin(Math.sin(tilt * rad) / r.nOrdinary)) / Math.sin(r.criticalO * rad)) / rad;
  for (const [tilt, angle] of [[1.2, 86.92], [1.4, 84.73], [1.6, 83.21]]) near(exit(tilt), angle, 0.1, `° at ${tilt}°`);
});

test("counting DNA fragments: Biomol. Detect. Quantif. (2019), 22159 counts in 1200 s, 19.4309 s blocked, factor 1.0165", () => {
  // doi 10.1016/j.bdq.2019.100083. Each count blocks the detector for the mean pulse width.
  const deadTime = (19.4309 / 22159) * 1e9;
  const r = run("/detectors/photon-counting", { meanCounts: 22159, deadTime, countRate: (22159 * 1.0165) / 1200, integrationTime: 1200 });
  near(r.recordedCounts, 22159, 1, "counts");
  near(1 / (1 - r.countLoss / 100), 1.0165, 0.00005, "factor");
});

test("critical power for self-focusing at 800 nm: Sensors 23, 9163 (2023), 1.761 MW in water, 0.917 in ethanol, 1.725 in salt water", () => {
  // doi 10.3390/s23229163, Table 1; n₂ in 10⁻¹⁶ cm²/W. The threshold measured for a filament with 50 fs pulses is 12 to 24 MW:
  // the pulses spread in the liquid, which the page leaves out.
  const critical = (n0: number, n2: number) => run("/wave-optics/kerr-lens", { wavelength: 800, n0, n2 }).criticalPower;
  for (const [n0, n2, power] of [[1.33, 4.1, 1.761], [1.36, 7.7, 0.917], [1.3585, 7.52, 0.94], [1.3501, 4.125, 1.725]])
    near(critical(n0, n2), power, 0.0015, `MW at n₂ = ${n2}`);
});

test("confocal beads at 980 nm, NA 1.49, 60 µm pinhole: Sci. Rep. 8, 13770 (2018), 0.6 ± 0.1 µm deep; 0.56 here", () => {
  // doi 10.1038/s41598-018-31928-y. 150×, so 120 µm at the pinhole is 1 AU. The oil index is not printed: 1.515, the page's default.
  // The measured width of 0.5 ± 0.1 µm is about twice the ideal 0.26 µm; the paper blames aberrations and index mismatch.
  const r = run("/imaging/confocal-pin-hole", { wavelength: 980, na: 1.49, magnification: 150, nImmersion: 1.515, pinholeAU: 0.5 });
  near(r.airyPinhole, 120, 0.5, "µm for 1 AU");
  near(r.pinholeDiameter, 60, 0.5, "µm");
  near(r.lateral, 260, 5, "nm wide");
  near(r.section, 560, 0.5, "nm deep");
});

test("second-harmonic microscope at 1040 nm, NA 1.2: Biomed. Opt. Express 4, 909 (2013), 340 and 860 nm", () => {
  // doi 10.1364/BOE.4.000909, water immersion.
  const r = run("/imaging/second-harmonic-generation", { wavelength: 1040, na: 1.2, n: 1.33 });
  near(r.lateral, 340, 5, "nm wide");
  near(r.axial, 0.86, 0.005, "µm deep");
});

test("stimulated Raman microscope at 793 and 1030 nm, NA 1.2: Sci. Adv. 12, eaec0523 (2026), 80 nm beads 323 ± 34 nm wide; 288 here", () => {
  // doi 10.1126/sciadv.aec0523. The paper simulates about 300 nm and about 1 µm for this focus; the page's paraxial depth is 0.74 µm.
  const r = run("/imaging/stimulated-raman-microscopy", { pumpWavelength: 793, ramanShift: 1e7 / 793 - 1e7 / 1030, na: 1.2, n: 1.33 });
  near(r.stokesWavelength, 1030, 0.01, "nm");
  near(r.lateral, 288, 0.5, "nm wide");
  near(r.axial, 0.736, 0.001, "µm deep");
});

test("lowest electron density for local equilibrium: RSC Adv. 10, 39553 (2020), 8.85 × 10¹⁵ cm⁻³ at 10 000 K and 3.82 eV; 8.92 here", () => {
  // doi 10.1039/d0ra06582j. Its own formula, 1.6 × 10¹² √T ΔE³, gives 8.92 with the printed inputs.
  near(run("/spectroscopy/libs-analysis", { temperature: 10000, deltaE: 3.82 }).mcWhirterLimit, 8.92e15, 0.005e15, "cm⁻³");
});

test("Fourier spectrometer with 860 µm of path difference: Sensors 16, 1611 (2016), 0.33 nm at 531.9 nm, 0.55 nm measured (not counted as a comparison)", () => {
  // doi 10.3390/s16101611. The paper puts the measured 19.4 cm⁻¹ down to mirror tilt, vibration and noise.
  const r = run("/spectroscopy/michelson-interferometer", { wavelength: 0.5319, maxOPD: 860 });
  near(r.resolution, 11.63, 0.005, "cm⁻¹");
  near(531.9 / r.resolvingPower, 0.33, 0.002, "nm");
});

test("reset noise of a 1.34 fF pixel: Sensors 17, 2704 (2017), 14 electrons and 120 µV per electron; 14.7 and 119.6 here", () => {
  // doi 10.3390/s17122704. The temperature is not printed: 300 K, the page's default. 14.0 electrons would need 272 K.
  const r = run("/detectors/reset-noise", { capacitance: 1.34e-15, temperature: 300 });
  near(r.noiseElectrons, 14.7, 0.05, "electrons");
  near(r.conversionGain, 119.6, 0.05, "µV per electron");
});

test("sum frequency of 532 and 800 nm with 3700 cm⁻¹: PNAS 121, e2402550121 (2024), 445 and 617 nm", () => {
  // doi 10.1073/pnas.2402550121.
  const shortest = (visWavelength: number) => run("/spectroscopy/sum-frequency-gen", { visWavelength, irMaxCm: 3700 }).sfgWavelengthMin;
  near(shortest(532), 445, 0.51, "nm");
  near(shortest(800), 617, 0.5, "nm");
});

test("EMCCD against sCMOS: Sci. Rep. 7, 1542 (2017), sCMOS is ahead above 7 photons per pixel", () => {
  // doi 10.1038/s41598-017-01606-6. Efficiency 95 % and 72 %, read noise 0.5 (already divided by the gain, hence × 1000) and 1.6 electrons.
  const lead = (photons: number) => {
    const at = (signalElectrons: number) =>
      run("/detectors/electron-multiplying", { signalElectrons, darkCurrent: 0, emGain: 1000, emccdReadNoise: 500, scmosReadNoise: 1.6 });
    return at(0.72 * photons).scmosSnr - at(0.95 * photons).emccdSnr;
  };
  assert.ok(lead(6) < 0);
  assert.ok(lead(7) > 0);
});

test("dynamic range from well and read noise: 31.3 ke⁻ and 71.5 e⁻, 52.8 dB; 20 ke⁻ and 0.35 e⁻, 95 dB", () => {
  // IEEE Nucl. Sci. Symp. Conf. Rec. 2010, 3438, doi 10.1109/NSSMIC.2010.5874445, and Sci. Rep. 12, 13869 (2022), doi 10.1038/s41598-022-17952-z.
  // Both take well over read noise, so the page's converter steps and dark charge are switched off (24 bits, no dark current).
  const range = (fullWellCapacity: number, readNoise: number) =>
    run("/imaging/dynamic-range", { fullWellCapacity, readNoise, darkCurrent: 0, bitDepth: 24 }).dynamicRange;
  near(range(31300, 71.5), 52.8, 0.05, "dB");
  near(range(20000, 0.35), 95, 0.2, "dB");
});

test("nollmotzite: Acta Cryst. B 74, 362 (2018), 2V = 37 ± 1° measured, 34.6° calculated from the indices, optically negative", () => {
  // doi 10.1107/S2052520618007321. Indices 1.615, 1.750 and 1.765 in white light.
  const r = run("/polarization/conoscopic", { crystal: "biaxial", nAlpha: 1.615, nBeta: 1.75, nGamma: 1.765 });
  near(r.twoV, 34.6, 0.05, "°");
  assert.equal(r.sign, -1);
});

test("muons in a 5 × 5 × 0.35 mm silicon chip: Nat. Commun. 16, 6428 (2025), one per 592 s measured, flux 0.80 cm⁻² min⁻¹", () => {
  // doi 10.1038/s41467-025-61385-x. The cross-section of the upright chip is 0.131 cm²; the flux measured in the laboratory is 0.0133 s⁻¹ cm⁻².
  // The page's default flux of 1 cm⁻² min⁻¹ is 25 % higher and gives 1.29.
  const hits = (flux: number) => run("/detectors/cosmic-rays", { sensorArea: 0.131, exposureTime: 592, flux }).hits;
  near(hits(0.0133 * 60), 1.03, 0.005, "muons");
  near(hits(1), 1.29, 0.005, "muons at the default flux");
});

test("speckle on a camera at 785 nm and f/8: Neurophotonics 12, 015006 (2025), 20.2 µm at 0.32×, 21.9 µm at 0.43×", () => {
  // doi 10.1117/1.NPh.12.1.015006. The paper takes the full width 2.44λ(1 + M)f/#; the page gives the radius to the first zero, half of it.
  const width = (magnification: number) => 2 * run("/imaging/speckle-imaging", { wavelengthNm: 785, fNumber: 8, magnification }).subjectiveFirstZero;
  near(width(0.32), 20.2, 0.05, "µm");
  near(width(0.43), 21.9, 0.05, "µm");
});

test("photodiode with 70 fF, 50 Ω load and 40 Ω contacts: Sensors 25, 2841 (2025), RC bandwidth about 25 GHz", () => {
  // doi 10.3390/s25092841. The 70 fF are measured beyond −1 V, so the page's own bias dependence is switched off.
  const r = run("/detectors/capacitance", { zeroBiasCap: 0.07, reverseBias: 0, loadResistance: 50, seriesResistance: 40 });
  near(r.rcBw / 1000, 25.3, 0.05, "GHz");
});

test("0.1 % of stray light: HardwareX 9, e00161 (2021), absorbance 1 reads 0.99568 and 2 reads 1.959", () => {
  // doi 10.1016/j.ohx.2020.e00161. The paper leaves the stray light out of the reference beam; the page includes it and gives 0.99611.
  const reads = (absorbance: number) => run("/spectroscopy/stray-light", { strayLightRatio: 0.001, absorbance }).measuredAbsorbance;
  near(reads(1), 0.99568, 0.0005, "at 1");
  near(reads(2), 1.959, 0.0005, "at 2");
});

test("second Gooch-Tarry minimum of 4.15 µm of 5CB at 458 nm: Sci. Rep. 8, 16869 (2018), 2Δn·d/λ = 3.82", () => {
  // doi 10.1038/s41598-018-35095-y, nₑ = 1.763 and nₒ = 1.552. The ideal minimum is √15 = 3.87.
  const r = run("/polarization/liquid-crystal-polarizer", { wavelength: 458, neNo: 1.763 - 1.552, cellThickness: 4.15, twistAngle: 90, polarizer: 0, analyzer: 0 });
  near(2 * r.dndOverLambda, 3.82, 0.005, "");
  assert.ok(r.transmission < 0.1);
});

test("mirror loss of a 1.99 mm InGaAs laser with cleaved facets of 0.346: Sci. Rep. 12, 5010 (2022), 5.33 cm⁻¹", () => {
  // doi 10.1038/s41598-022-09136-6.
  near(run("/wave-optics/diode-laser-resonator", { cavityLength: 1990, mirrorR1: 0.346, mirrorR2: 0.346 }).mirrorLoss, 5.33, 0.005, "cm⁻¹");
});

test("largest diffraction angle of a 6.4 µm modulator at 532 nm: Sci. Rep. 12, 6649 (2022), ± 2.38°", () => {
  // doi 10.1038/s41598-022-10355-0.
  near(run("/imaging/computer-generated-holography", { wavelengthNm: 532, pixelPitchUm: 6.4 }).maxAngle, 2.38, 0.005, "°");
});

test("pupils of two 4× objectives with a 180 mm tube lens: Neurophotonics 5, 025001 (2018), 25.2 and 45 mm, field 6.63 mm", () => {
  // doi 10.1117/1.NPh.5.2.025001. Numerical apertures 0.28 and 0.5; field number 26.5 for the first.
  const objective = (objNa: number, fieldNumber: number) => run("/imaging/illumination", { objMag: 4, objNa, tubeFocal: 180, fieldNumber });
  near(objective(0.28, 26.5).backAperture, 25.2, 0.05, "mm");
  near(objective(0.28, 26.5).fieldOfView / 1000, 6.63, 0.006, "mm");
  near(objective(0.5, 22).backAperture, 45, 0.05, "mm");
});

test("imaging bundle of 4500 fibres of 7.5 µm: Appl. Opt. 59, 536 (2020), 0.53 mm across; 0.54 mm with a round edge, 0.59 mm in full rings", () => {
  // doi 10.1364/AO.59.000536. Full hexagonal rings take the circle around their corners; the real bundle is filled to a round edge.
  const across = (packing: string) => run("/fiber-optics/fiber-bundle", { fiberCount: 4500, fiberCladDia: 7.5, fiberCoreDia: 6, packing }).D;
  near(across("round"), 0.535, 0.001, "mm with a round edge");
  near(across("hexagonal"), 0.5925, 0.0001, "mm in full rings");
});

// University of Alberta, Department of Environment, Health & Safety, Laser Safety Manual (revised November 2017). Limits of ANSI Z136.1-2014.
test("eyewear for 0.5 W at 532 nm: University of Alberta manual (2017), optical density 2.7", () => {
  // 0.25 s; all the power is taken to enter the 7 mm pupil. This is the density for one direct exposure, not a choice of eyewear.
  near(run("/laser-safety/diode-laser-safety", { power: 500, wavelength: 532, exposureTime: 0.25 }).opticalDensity, 2.7, 0.05, "optical density");
});

test("ruby pulse of 0.1 J: University of Alberta manual (2017), 8.0 km direct and 150 cm at 45° from a matt surface", () => {
  // 20 ns, 694 nm, reflectance 0.2. The manual spreads the pulse evenly over 7 mm and 1 mrad; the page takes 1/e² sizes, √2 larger for the
  // same irradiance on the axis. The page views the surface along its normal, 1.78 m; cos 45° gives the manual's distance.
  const ruby = { power: 0.1 / 20e-9, wavelength: 694, exposureTime: 20e-9, materialReflectivity: 20, beamDia: 7 * Math.SQRT2, divergence: Math.SQRT2 };
  const r = run("/laser-safety/industrial-laser-safety", ruby);
  near(r.nohdDirect / 1000, 8.0, 0.05, "km");
  near(r.diffuseDistance, 1.784, 0.002, "m");
  near(100 * r.diffuseDistance * Math.sqrt(Math.cos(Math.PI / 4)), 150, 0.5, "cm at 45°");
});

test("argon laser of 8 W in the sky: SAND2004-1111 (2004), example 1, 511 m, 2.55, 11.4 and 114 km", () => {
  // osti.gov/servlets/purl/918747. 514 nm, 0.8 cm, 1.25 mrad at 1/e (√2 larger at 1/e²). The report rounds the eye limit to 2.5 mW/cm²; 2.55 here.
  const r = run("/laser-safety/green-laser-pointer", { power: 8000, wavelength: 514, beamDia: 8 * Math.SQRT2, divergence: 1.25 * Math.SQRT2 });
  near(r.nohd, 511, 6, "m");
  near(r.flashBlindRange / 1000, 2.55, 0.005, "km");
  near(r.glareRange / 1000, 11.4, 0.05, "km");
  near(r.distractionRange / 1000, 114, 0.5, "km");
});

test("3D scanner of 8 mW at 780 nm: SAND2004-6417 (2005), two passes at 266.7 cm, 104.4 µs and 1.035 µJ per pass", () => {
  // osti.gov/servlets/purl/920773. Mirror at 4 turns per second, 2.5 mm, 0.5 mrad. The report's 0.8355 µJ enters the pupil in a pass, so its
  // single-pass limit, 2.688 µJ/cm² over 0.385 cm², allows 9.9 mW. The pass is timed at half power here: 102.3 µs.
  const at = (workingDistance: number, passes: number) => run("/laser-safety/scanning-mpe", {
    wavelength: 780, power: 8, beamDiam: 2.5, divergence: 0.5, workingDistance, scanAngle: 360, scanRate: 4,
    exposureTime: 0.25 * passes, scanDirection: "one", exposureBasis: "custom",
  });
  near(at(266.7, 2).passDuration, 104.4, 2.2, "µs");
  assert.equal(at(266.7, 2).passes, 2);
  near(at(266.7, 2).maxPowerScanned, (8 * 2.688 * 0.385) / 0.8355, 0.06, "mW");
  // ANSI Z136.1-2000 also lowers the limit by N^(-1/4), here to 8.33 mW; ICNIRP 2013 and IEC 60825-1:2014 (A.3) do not for a point source. The hazard distance is
  // 214 cm in the report and 111 cm here.
  assert.equal(at(266.7, 2).bindingRule, 1);
  assert.ok(at(110, 5).powerOverMax > 1 && at(112, 5).powerOverMax < 1);
});

// IEC 60825-1, edition 1.2 (2001): 1993 with amendments 1 and 2, Annex A. Since replaced by the 2014 edition; only results that rest on
// geometry or on limits that have not changed are compared, and the others are given with both numbers.
test("hazard distances: IEC 60825-1 (2001), examples A.5-1, A.5-2 and A.5-4, 1.018 km, 7.07 km and 65.4 m", () => {
  const nohd = (power: number, wavelength: number, mm: number, mrad: number) => run("/laser-safety/nohd", {
    power, wavelength, exposure: 180, beamDia: mm * Math.SQRT2, divergence: mrad * Math.SQRT2, beamGrowth: "linear",
  }).nohd;
  near(nohd(4000, 550, 1, 0.7), 1018, 1, "m");
  near(nohd(4000, 550, 7, 0.1), 7070, 5, "m");
  // The standard compares the irradiance on the axis with the limit; the page averages it over the 7 mm pupil, which this 19 mm beam overfills.
  near(nohd(3, 633, 13, 0.1), 58.9, 0.1, "m");
});

test("light from a fibre end: IEC 60825-1 (2001), examples A.6-1 and A.6-3, 4.94 mm at 14 mm and 11.7 mm at 100 mm", () => {
  // Diameters at 1/e. The standard takes the numerical aperture at 5 % of the peak, rounds the ratio to 1.7 and writes NA for the tangent.
  const width = (input: Record<string, number | string>, mm: number) =>
    (run("/laser-safety/fiber-laser-safety", input).divergence / 1000) * mm / Math.SQRT2;
  near(width({ fiberType: "multi", wavelength: 850, fiberCoreDia: 100, na: 0.3 }, 14), 4.94, 0.08, "mm");
  near(width({ fiberType: "single", wavelength: 1300, fiberCoreDia: 10 }, 100), 11.7, 0.05, "mm");
});

test("fibre of NA 0.3 at 850 nm: IEC 60825-1 (2001), example A.6-1, 20 mW through 7 mm at 100 mm", () => {
  // The 2001 edition calls this Class 1M; the 2014 edition measures Class 1 in the same place, so the page gives it as the Class 1 limit.
  const { divergence } = run("/laser-safety/fiber-laser-safety", { fiberType: "multi", wavelength: 850, fiberCoreDia: 100, na: 0.3 });
  near(run("/laser-safety/classification", { power: 19, wavelength: 850, beamDia: 0.1, divergence }).class1Max, 20, 0.5, "mW");
});

test("Nd:YAG pulses of 1 ms at 20 Hz: IEC 60825-1 (2001), example A.4-2, 0.506 J/m² for one pulse", () => {
  // Through 7 mm. The 2001 edition then lowers it by N^(-1/4) to 0.135 J/m² for 200 pulses; ICNIRP 2013 does not for a point source.
  const r = run("/laser-safety/pulsed-mpe", { wavelength: 1060, pulseDuration: 1e6, prf: 20, exposureTime: 10, beamDiam: 2 });
  near(r.maxPulseEnergy / (Math.PI * 3.5 ** 2), 0.506, 0.001, "J/m²");
  assert.equal(r.pulses, 200);
});

// IEC 60825-1:2014, Annex B.3. The standard multiplies limits rounded to two figures.
test("classes of five lasers: IEC 60825-1:2014, examples B.3.1 to B.3.5", () => {
  const cls = (input: Record<string, number>) => run("/laser-safety/classification", input);
  const ael = (input: Record<string, number>) => run("/laser-safety/ael-limits", input);
  // B.3.1: HeNe laser of 50 mW, 3 mm, 1 mrad: above 5 mW (3R), below 0.5 W: Class 3B.
  const hene = cls({ power: 50, wavelength: 633, beamDia: 3, divergence: 1 });
  assert.equal(hene.classRank, 6);
  near(hene.class3RMax, 5, 0.01, "mW");
  near(hene.class3BMax, 500, 1, "mW");
  // B.3.2: diode of 12 mW at 900 nm, 0.5 rad: Class 1, whose limit is 0.98 mW through 7 mm (0.967 unrounded).
  assert.equal(cls({ power: 12, wavelength: 900, beamDia: 0.001, divergence: 500 }).classRank, 1);
  near(ael({ wavelength: 900, emissionDuration: 1 }).cw1, 0.98, 0.015, "mW");
  // B.3.3: 25 ns pulses, Class 3B limits 150 mJ at 1060 nm and 30 mJ at 530 nm.
  near(1000 * ael({ wavelength: 1060, emissionDuration: 25e-9 }).energy3B, 150, 0.01, "mJ");
  near(1000 * ael({ wavelength: 530, emissionDuration: 25e-9 }).energy3B, 30, 0.01, "mJ");
  // B.3.4: CO₂ laser of 0.4 W, 2 mm, 1 mrad: Class 3B.
  assert.equal(cls({ power: 400, wavelength: 10600, beamDia: 2, divergence: 1 }).classRank, 6);
  // B.3.5: 694 nm, 1 µs at 500 Hz: 0.03 J for one pulse, 0.5 W on average, so 1 mJ a pulse.
  const ruby = ael({ wavelength: 694, emissionDuration: 1e-6 });
  near(ruby.energy3B, 0.03, 1e-5, "J");
  near(ruby.cw3B / 500, 1, 0.001, "mJ");
});

test("array of 20 emitters: IEC 60825-1:2014, interpretation sheet 1 (2017), Class 2 at 1.23, 1.66 and 19.2 mW", () => {
  for (const [alpha, limit] of [[1.85, 1.23], [2.5, 1.66], [28.9, 19.2]]) {
    near(run("/laser-safety/ael-limits", { wavelength: 550, emissionDuration: 1, alpha }).cw2, limit, limit * 0.005, "mW");
  }
});

test("haze at 20 km visibility and 550 nm: IEC 60825-1 (2001), example A.5-3, 0.195 per km", () => {
  // The page adds the aerosol (0.184) and the air's own scattering (0.011).
  near(run("/laser-safety/atmospheric-attenuation", { wavelength: 550, visibility: 20 }).extinction, 0.195, 0.001, "per km");
});

test("thermal relaxation of blood vessels: Patil 2023, Table 1, 1.2 ms at 50 µm to 42.6 ms at 300 µm", () => {
  // The table is adapted from Anderson and Parrish, whose d²/(16κ) the page uses; it rounds to two or three figures.
  for (const [diameter, ms] of [[10, 0.048], [20, 0.19], [50, 1.2], [100, 4.8], [200, 19.0], [300, 42.6]]) {
    near(run("/laser-safety/medical-laser-safety", { targetSize: diameter, targetShape: "cylinder" }).relaxationTime, ms, ms * 0.017, "ms");
  }
});

test("dynamic range of a sensor with 40,000 e⁻ and 1.1 e⁻ of noise: Takayanagi et al. 2018, 91 dB", () => {
  near(run("/detectors/saturation", { fullWellCapacity: 40000, readNoise: 1.1, bitDepth: 16 }).dynamicRange, 91, 0.5, "dB");
});

test("dynamic range by photon transfer: Qu et al. 2010, 52.8 ± 0.7 dB", () => {
  near(run("/detectors/photon-transfer", { gain: 11.3, readNoise: 71.5, wellCapacity: 31300 }).dynamicRange, 52.8, 0.1, "dB");
});

test("shot-noise detectivity of a Schottky diode: Abubakr et al. 2026, 4.7e9 Jones at 4 mA/W, 0.21 µA and 0.096 cm²", () => {
  // 4 mA/W at 1.2 µm is a quantum efficiency of 0.4 %, below the page's 1 %, so D* is scaled by the responsivity. R₀A is set high: the paper counts shot noise only.
  const r = run("/detectors/detectivity", { wavelength: 1200, cutoff: 2000, qe: 0.01, darkCurrent: 210, area: 9.6, r0a: 1e14 });
  near((r.detectorDStar * 0.004) / r.responsivity / 1e9, 4.7, 0.1, "1e9 Jones");
});

test("excess noise of avalanche photodiodes: Kopytko et al. 2022, Table 3", () => {
  // The table's 4.58 stands under M = 10, but k = 0.097 gives it at that detector's largest gain, 29 (2.69 at 10).
  const f = (kFactor: number, gain: number) => run("/detectors/excess-noise", { gain, kFactor }).excessNoise;
  for (const [k, gain, printed] of [[0.15, 10, 3.11], [0.3, 10, 4.33], [0.4, 10, 5.14], [0.5, 10, 5.95], [0.04, 10, 2.25], [0.27, 6, 2.95], [0.097, 29, 4.58]]) {
    near(f(k, gain), printed, printed * 0.013, "");
  }
});

test("streak camera with a 44 ps pulse: Lerche et al. 2004, Table 3, 45, 54 and 93 ps measured", () => {
  // Static line of 12 pixels, 10 ps of transit-time spread. The page takes the line as a rectangle, the report adds widths in quadrature
  // (46, 54 and 94 ps), so the page reads low where the line dominates: 45.4, 49.6 and 84.3 ps. The pixel size cancels.
  const width = (psPerPixel: number) => run("/detectors/streak-camera", {
    sweepSpeed: 10 / psPerPixel, slitWidth: 120, magnification: 1, ccdPixelSize: 10, temporalResolution: 10, jitter: 44, lpmm: 1000,
  }).resolution;
  near(width(0.6), 45, 1, "ps");
  near(width(2.4), 54, 5, "ps");
  near(width(6.9), 93, 9, "ps");
});

test("mode-field mismatch of 2.34 and 10 µm: Chen et al. 2025, 7.06 dB", () => {
  near(run("/fiber-optics/splice-loss", { lateralOffset: 0, angularMisalign: 0, gap: 0, coreDiam: 2.34, mfd2: 10 }).mismatchLoss, 7.06, 0.005, "dB");
});

test("pulse of 7.7 nm at 800 nm stretched by ±0.11 ps²: Durst et al. 2019, 111 fs to 2.41 ps measured", () => {
  // The paper's own calculation gives 122 fs and 2.56 ps; its dispersion is printed as 1.1e5 fs².
  const r = run("/wave-optics/chirped-pulse", { wavelength: 800, inputBandwidth: 7.7, stretchRatio: 2560 / 122 });
  near(r.transformLimited, 122, 0.5, "fs");
  near(r.transformLimited, 111, 12, "fs");
  near(r.stretchedDuration, 2.41, 0.17, "ps");
  near(r.stretcherGdd, 0.11, 0.005, "ps²");
});

test("locking range at an injection ratio of 0.03 and α = 3: Sun et al. 2025, about 26 GHz", () => {
  // Their eq. (2) takes the laser's frequency over its quality factor, 4000, as the coupling rate, and is the lower edge of the page's range.
  const couplingRate = 299792.458 / 1550 / 4000 * 1000;
  near(-run("/wave-optics/injection-locking", { masterPower: 0.3, slavePower: 10, alpha: 3, couplingRate }).lowerEdge, 26, 0.6, "GHz");
});

test("parametric gain of 18 mm of BBO at 320 MW/cm²: Zhang et al. 2000, 6600 ± 10 % measured", () => {
  // Pump at 532 nm and signal at 1056 nm, both collinear. d_eff and the indices are not printed: they are those of the crystal page.
  const power = 320e6 * Math.PI * 0.1 ** 2 / 2 / 1000; // kW, for 320 MW/cm² on the axis of a beam of 1 mm radius
  const { nOmega } = SHG_CRYSTALS.bbo;
  const r = run("/wave-optics/optical-parametric-amplifier", {
    pumpWavelength: 532, signalWavelength: 1056, crystalLength: 18, dEff: SHG_CRYSTALS.bbo.deff * 1e12, nPump: nOmega, nSignal: nOmega, nIdler: nOmega,
    peakPower: power, beamRadius: 1000,
  });
  near(r.gain, 6600, 660, "");
});

test("focal volume and diffusion by fluorescence correlation: Hauck et al. 2018, 1.049 fL and 45.0, 41.6 and 40.1 µm²/s", () => {
  // κ = 4.59 and the volume are printed; w0 = 0.345 µm follows from them. The volume is π^1.5·w0²·z0.
  const w0 = 0.345, z0 = 4.59 * w0;
  const at = (tauD: number) => run("/imaging/fcs", { w0, z0, tauD });
  near(at(0.66).volume, 1.049, 0.002, "fL");
  for (const [ms, d] of [[0.66, 45.0], [0.73, 41.6], [0.75, 40.1], [0.082, 363]]) near(at(ms).diffusionCoefficient, d, d * 0.022, "µm²/s");
});

test("dispersion on a camera behind 1800 lines/mm and 750 mm: Tu et al. 2021, 0.0098 nm per pixel measured", () => {
  // Littrow mount, 13.5 µm pixels; the mercury lines at 365.015 and 366.328 nm stand 134 pixels apart. The page gives 139, 4 % more.
  const at = (centreWL: number) => run("/spectroscopy/spectral-range", {
    grooveDensity: 1800, order: 1, deviation: 0, focalLength: 750, centreWL, detectorWidth: 2048 * 0.0135, detectorPixels: 2048,
  });
  near(at(365.67).range / 2048, 0.0098, 0.0004, "nm/px");
  near(at(478.35).incidence, 25.5, 0.005, "°");
});

test("gain of a microchannel plate in a finished tube: Eberhardt 1979, Tables I and II, 100, 300 and 1000 (not counted, his constants are fitted to it)", () => {
  // α = 40, 12.5 µm channels; the page's defaults are his constants for this plate.
  const gain = (appliedVoltage: number) => run("/detectors/microchannel-plate", { numPlates: 1, channelDiameter: 12.5, channelLength: 0.5, appliedVoltage });
  for (const [volts, printed, perStage] of [[671, 100, 1.29], [738, 300, 1.39], [821, 1000, 1.51]]) {
    ratios([[gain(volts).plateGain, printed]], 1, 1.02, "gain");
    near(gain(volts).stageGain, perStage, 0.01, "");
  }
});

test("gain of microchannel plates of L/d 42 and 80: MCPSim, arXiv:2310.05122, Table 3 and Fig. 13, measured (not counted as a comparison)", () => {
  // With β and V_c fitted to the first plate the second follows from its length: 0.7 to 0.9 of the measured gain at 800 to 1000 V, less below.
  // Schagen's formula, used here before, gave 0.04 to 0.16 of the first curve and less than a tenth of the second.
  const gain = (channelDiameter: number, channelLength: number, appliedVoltage: number, fit = {}) =>
    run("/detectors/microchannel-plate", { numPlates: 1, channelDiameter, channelLength, appliedVoltage, ...fit }).plateGain;
  const fit = { stageSpacing: 3.16, crossover: 26.9 };
  ratios([[700, 1060], [750, 2040], [800, 3650], [850, 6500], [900, 10600]].map(([v, g]) => [gain(10, 0.42, v, fit), g]), 0.97, 1.03, "fitted plate");
  ratios([[800, 60], [900, 400], [1000, 3200]].map(([v, g]) => [gain(6, 0.48, v, fit), g]), 0.67, 0.89, "second plate");
  ratios([[gain(6, 0.48, 700, fit), 7.8]], 0.46, 0.46, "second plate at 700 V");
  // With the default constants, a plate after scrubbing and sealing, the first one comes out at 0.11 to 0.22 of the measured gain.
  ratios([[gain(10, 0.42, 700), 1060], [gain(10, 0.42, 900), 10600]], 0.11, 0.22, "default constants");
});

test("effective read noise of 30 e⁻ behind a gain of 100: Stuurman and Vale 2016, 0.3 e⁻, noise factor about 1.41", () => {
  const r = run("/detectors/em-gain", { emGain: 100, readNoise: 30 });
  near(r.effectiveRead, 0.3, 0.001, "e⁻");
  near(Math.sqrt(r.enf2), 1.41, 0.01, "");
});

test("modes of a 200 µm slab of index 1.460 in air at 532 nm: Chen and Andrews 2024, about 800 TE", () => {
  near(run("/wave-optics/optical-waveguide", { nCore: 1.46, nClad: 1, wavelength: 532, coreWidth: 200 }).modes, 800, 5, "");
});

test("compensating fibre of −80 ps/(nm·km) for 49.36 km at 17.24: Cho et al. 2022, Table 1, 10.64 km", () => {
  near(run("/fiber-optics/dispersion-comp", { dispersion: 17.24, fiberLength: 49.36, compDispersion: -80 }).dcfLength, 10.64, 0.005, "km");
});

test("net dispersion of a link: Yen et al. 2016, 16 ps/nm; Cho et al. 2022, Table 1, 0 to 240 ps/nm", () => {
  const net = (lengthSMF: number, dispSMF: number, lengthDCF: number, dcfDispersion: number) =>
    run("/fiber-optics/dispersion-map", { lengthSMF, dispSMF, lengthDCF, dcfDispersion }).netDispersion;
  near(net(10, 17, 4, -38.5), 16, 0.01, "ps/nm");
  for (const [smf, dcf, printed] of [[49.36, 10.64, 0], [49.98, 10.02, 60], [51.83, 8.17, 240]]) near(net(smf, 17.24, dcf, -80), printed, 0.5, "ps/nm");
});

test("true zero-order quarter-wave plate of quartz at 633 nm: Ermolaev et al. 2026, 17.5 µm", () => {
  near(run("/polarization/retarder-types", { wavelength: 633, retardance: 0.25 }).zeroThickness, 17.5, 0.1, "µm");
});

test("Wollaston prism of α-BBO cut at 45°: Swadling and Katz 2022, beams about 20° apart and 0.5° off centre", () => {
  // Indices from the Sellmeier equations printed there. They quote a smallest angle of 15.9°; the same equations give 15.5° at 3.5 µm.
  const at = (um: number) => {
    const w = um * um;
    return run("/polarization/birefringent-polarizer", {
      crystal: "custom", type: "wollaston", prismAngleDeg: 45, wavelength: um * 1000,
      nO: Math.sqrt(2.7471 + 0.01878 / (w - 0.01667) - 0.01516 * w), nE: Math.sqrt(2.3174 + 0.01224 / (w - 0.01822) - 0.01354 * w),
    });
  };
  const r = at(0.23);
  near(r.separation, 20, 0.2, "°");
  near((r.sExit + r.pExit) / 2, 0.5, 0.05, "°");
  near(at(3.5).separation, 15.9, 0.5, "°");
});

test("dynamic range of a pixel of 103,448 e⁻ and 24.7 e⁻: Kim et al. 2019, Table 1, 72.4 dB measured", () => {
  near(run("/imaging/sensor-cmos", { wellCapacity: 103448, readNoise: 24.7, quantumEfficiency: 0.684, pixelPitch: 6.5 }).dynamicRangeDatasheet, 72.4, 0.05, "dB");
});

test("half-pitch resolution of Fourier ptychography at NA 0.4 + 0.93 and 0.4 + 1.2: Sun et al. 2017, theory and measurement", () => {
  // Measured on a resolution target; the shortest wavelength at NA 1.6 falls 13 % short of the limit.
  const halfPitch = (naIll: number, wavelength: number) => run("/imaging/computational-imaging", { na: 0.4, naIll, wavelength }).periodSynthetic / 2;
  near(run("/imaging/computational-imaging", { na: 0.4, naIll: 1.2 }).syntheticNa, 1.6, 1e-9, "");
  for (const [naIll, theory, measured] of [[0.93, 164, 173], [1.2, 136, 154]]) {
    near(halfPitch(naIll, 435), theory, 0.6, "nm");
    near(halfPitch(naIll, 435), measured, 0.13 * measured, "nm");
  }
});

test("bandwidth of a 40 mm fibre Bragg grating with a 37.7 dB dip: Chen et al. 2022, 92 pm measured (not counted as a comparison)", () => {
  // The index modulation is not printed. It follows from the depth of the dip, T = 1/cosh²(κL). The page gives 75 pm, 19 % less.
  const L = 0.04, wavelength = 1549.2e-9;
  const kappaL = Math.acosh(10 ** (37.7 / 20));
  const r = run("/fiber-optics/fiber-bragg-grating", {
    braggWavelength: 1549.2, effectiveIndex: 1549.2 / 1070, gratingLength: 40, indexModulation: (kappaL / L) * wavelength / Math.PI,
  });
  near(r.period, 535, 0.01, "nm");
  near(-10 * Math.log10(1 - r.peak / 100), 37.7, 0.05, "dB");
  near(r.fwhm, 0.0747, 0.0005, "nm");
  near(0.092 / r.fwhm, 1.23, 0.01, "measured/calculated");
});

test("reflection of a flat fibre end in air: Wei et al. 2024, 3.5 % or −14.5 dB; Du et al. 2026, 3.3 to 3.5 %", () => {
  const r = run("/fiber-optics/connector-return-loss", { n1: 1.444, n2: 1 });
  near(r.reflectedPower, 3.4, 0.11, "%");
  near(r.returnLoss, 14.5, 0.35, "dB");
});

test("splice of a 2.34 µm mode to a 10 µm mode at 1550 nm: Chen et al. 2025, 7.06 dB", () => {
  // The page takes the beam by its NA, λ/(π·w₀) with w₀ = 1.17 µm.
  near(run("/fiber-optics/coupling-efficiency", { sourceNa: 1.55 / (Math.PI * 1.17), mfd: 10, wavelength: 1550 }).lossDb, 7.06, 0.005, "dB");
});

test("Raman enhancement at a silver sphere of 15.5 nm radius: Mueller and Reich 2019, 2×10⁴ with a measured resonance width (not counted as a comparison)", () => {
  // Medium 2.31, Raman shift 0.3 eV. Silver of the page still loses less than their sphere (width 0.216 eV): 3.2 times higher.
  let max = 0;
  for (let laserWavelength = 395; laserWavelength <= 440; laserWavelength++)
    max = Math.max(max, run("/spectroscopy/surface-enhanced-raman", { radius: 15.5, distance: 0, mediumIndex: Math.sqrt(2.31), ramanShift: 2420, laserWavelength }).efMax);
  near(max / 1e4, 6.35, 0.1, "×10⁴");
  // The dipole formula with a Drude silver that resonates at their 2.87 eV and has their full width of 0.216 eV.
  const intensity = (w: number) => {
    const d = w * w + 0.216 ** 2, re = 5 - 8.9 ** 2 / d, im = (8.9 ** 2 * 0.216) / (w * d);
    return (9 * (re * re + im * im)) / ((re + 4.62) ** 2 + im * im);
  };
  near((intensity(2.87) * intensity(2.57)) / 1e4, 2, 0.7, "×10⁴");
});

test("mixing angle of an excitonic dimer: Azaz et al. 2026, 31° at J = ΔE = 112 cm⁻¹ and 11° at 70 and 330 cm⁻¹", () => {
  const angle = (coupling: number, siteDifference: number) => run("/spectroscopy/two-dimensional", { coupling, siteDifference }).mixingAngle;
  near(angle(112, 112), 31, 0.8, "°");
  near(angle(70, 330), 11, 0.5, "°");
  near(Math.cos((angle(70, 330) * Math.PI) / 180) ** 2, 0.96, 0.005, "");
});

test("work of adhesion of water: Bîrleanu et al. 2023, Tables 3 and 4, five polymers before and after plasma", () => {
  const page = (contactAngle: number) => run("/thin-film/anti-fog", { contactAngle, waterTemp: 20 }).workOfAdhesion;
  const printed = [
    [100.2, 59.9], [102.5, 57.0], [109.0, 49.0], [103.2, 56.2], [63.3, 105.5], [64.7, 103.9], [64.1, 104.6],
    [42.5, 126.5], [58.5, 110.8], [59.4, 109.8], [57.9, 111.5], [59.3, 110.0], [40.3, 128.3],
  ];
  for (const [angle, w] of printed) near(page(angle), w, 0.15, "mJ/m²");
  // Two printed values, 68.7 at 91.5° and 106.5 at 65.4°, do not follow from the printed angles: γ(1 + cos θ) is 70.9 and 103.1.
  near(page(91.5), 70.9, 0.15, "mJ/m²");
  near(page(65.4), 103.1, 0.15, "mJ/m²");
});

test("photons in a one for an error ratio of 10⁻⁹: Zimmermann et al. 2017, 21", () => {
  // Half of the ones that arrive empty are errors: exp(−N)/2 = 10⁻⁹ gives 20.03, and 21 is the next whole number.
  near(2 * run("/free-space-comms/ber", { darkCount: 0 }).requiredOok1e9, 20.03, 0.01, "");
  assert.equal(Math.ceil(2 * run("/free-space-comms/ber", { darkCount: 0 }).requiredOok1e9), 21);
});

test("grating spectrometer with 250 lines/mm and 48° between the beams: Huang et al. 2018, ±4° for 800 to 1800 nm", () => {
  // α − β = 48° fixes the incidence at each wavelength. The grating then turns by half the change of α + β.
  const grating = (wavelength: number) => {
    const rotation = Math.asin(wavelength / (2 * 4000 * Math.cos((24 * Math.PI) / 180))) * (180 / Math.PI);
    const r = run("/spectroscopy/dispersive-element", {
      grooveDensity: 250, incidentAngle: 24 + rotation, wavelengthMin: wavelength - 0.1, wavelengthMax: wavelength + 0.1, focalLength: 50,
    });
    near(24 + rotation - r.betaCentre, 48, 1e-3, "°");
    return { betaCentre: r.betaCentre, reciprocalDispersion: r.reciprocalDispersion, rotation: (24 + rotation + r.betaCentre) / 2 };
  };
  near(grating(1800).rotation - grating(800).rotation, 8, 0.05, "°");
  // At 1300 nm the beam from the 50 mm collimator meets the grating at a printed 14°. Its 50 µm slit then covers a printed 3.9 nm.
  near(-grating(1300).betaCentre, 14, 0.3, "°");
  near(grating(1300).reciprocalDispersion * 0.05, 3.9, 0.05, "nm");
});

test("noise of an image sensor at 30 000 charges: Lalanne et al. 2018, 325 or 39 dB in theory, 32 dB measured", () => {
  // Printed terms: shot 173, kTC 163, converter and source follower 135, PRNU of 0.6 % 180.
  const input = { meanSignal: 30000, darkSignal: 0, prnuPercent: 0.6, dsnu: 0, readNoise: Math.hypot(163, 135) };
  const ideal = run("/detectors/uniformity", input);
  near(ideal.spatialNoise, 180, 1e-6, "e⁻");
  near(ideal.totalNoise, 325, 3, "e⁻");
  near(ideal.snrDb, 39, 0.3, "dB");
  // The real sensor adds a dark-signal non-uniformity of 515, and its PRNU rises to 1.5 % near this signal.
  near(run("/detectors/uniformity", { ...input, dsnu: 515, prnuPercent: 1.5 }).snrDb, 32, 0.3, "dB");
});

test("gain of a silicon avalanche photodiode from −20 to 20 °C: Ikagawa et al. 2006, Fig. 1, one Hamamatsu S8664-55 at three fixed voltages", () => {
  // Breakdown 411 V at 25 °C (p. 4); it moves by 0.78 V/°C (maker's catalogue KAPD0001E, p. 8). Gain and slope are taken at 20 °C only.
  const breakdownVoltage = 411 - 5 * 0.78;
  const cases = [
    { bias: 330, gain: 17.79, below: 15.97, above: 19.96, measured: { 10: 21.35, 0: 26.2, [-10]: 31.99, [-20]: 39.0 } },
    { bias: 350, gain: 28.79, below: 25.39, above: 32.83, measured: { 10: 35.89, 0: 46.37, [-10]: 61.28, [-20]: 81.39 } },
    { bias: 370, gain: 51.5, below: 43.93, above: 61.18, measured: { 10: 69.26, 0: 100.2 } },
  ];
  for (const { bias, gain, below, above, measured } of cases)
    for (const [t, expected] of Object.entries(measured)) {
      // The slope is read from the gains 5 V below and above the bias.
      const input = {
        gainRef: gain, tempRef: 20, breakdownVoltage, margin: breakdownVoltage - bias, gainSlope: (100 * Math.log(above / below)) / 10, vbrCoeff: 0.78,
        tempMin: Number(t), tempMax: 40,
      };
      near(run("/detectors/gain-temperature", input).gainAtMin, expected, 0.05 * expected, `at ${bias} V and ${t} °C`);
    }
  // Miller's law, without the slope, is up to 27 % low.
  const miller = { gainCurve: "miller", gainRef: 17.79, tempRef: 20, breakdownVoltage, margin: breakdownVoltage - 330, vbrCoeff: 0.78, tempMin: -20, tempMax: 40 };
  near(run("/detectors/gain-temperature", miller).gainAtMin, 28.4, 0.1, "");
});

test("gain of a second silicon avalanche photodiode from −20 to 60 °C: Alimenti et al. 2024, measured at a fixed 382.3 V (not counted as a comparison)", () => {
  // Their fit to the measured gains, eq. (2). At 25 °C it gives 54.5; the certificate of their reference diode says 50 ± 1.
  const c = 0.0367, d = -0.0265;
  const measured = (T: number) => 16.2 + 6.0e-5 * Math.exp(c * 382.3 + d * T);
  // The bias that keeps the gain constant rises by −d/c = 0.72 V/°C; the slope of the fit with bias is 2.58 %/V.
  const input = { gainRef: measured(25), tempRef: 25, breakdownVoltage: 433, margin: 433 - 382.3, gainSlope: (100 * c * (measured(25) - 16.2)) / measured(25), vbrCoeff: -d / c };
  const cool = run("/detectors/gain-temperature", { ...input, tempMin: 0, tempMax: 60 });
  near(measured(0), 90.6, 0.1, "");
  near(cool.gainAtMin, measured(0), 0.05 * measured(0), "");
  near(cool.gainAtMax, measured(60), 0.01 * measured(60), "");
  // Close to breakdown the law runs ahead of the diode.
  near(measured(-20), 143, 0.5, "");
  near(run("/detectors/gain-temperature", { ...input, tempMin: -20, tempMax: 60 }).gainAtMin, 184, 0.5, "");
  // Miller's law: in it the bias for a constant gain is a fixed share of V_br, which sets the drift of V_br.
  const miller = { ...input, gainCurve: "miller", vbrCoeff: (-d / c) * (433 / 382.3), tempMin: -20, tempMax: 60 };
  near(run("/detectors/gain-temperature", miller).gainAtMin, 189, 1, "");
});

test("optical section of a thin fluorescent film: Wang et al. 2021 at NA 1.4, Hagen et al. 2025 at NA 0.85 and 1.42", () => {
  const section = (wavelength: number, na: number, refractiveIndex: number, pinhole: number) =>
    run("/imaging/optical-sectioning-thickness", { wavelength, na, refractiveIndex, pinholeAU: pinhole / ((1.22 * wavelength) / 1000 / na) });
  // Pinhole of 0.43 µm in the sample: 0.83 µm in theory, 0.85 ± 0.04 µm measured.
  near(section(525, 1.4, 1.515, 0.43).confocal, 0.83, 0.006, "µm");
  near(section(525, 1.4, 1.515, 0.43).confocal, 0.85, 0.04, "µm");
  // Spinning disk (Sensors 25, 7183, https://doi.org/10.3390/s25237183): 18 µm pinholes, emission filter at 575 nm.
  near(section(575, 0.85, 1, 18 / 20).confocal, 1.932, 0.1, "µm");
  // 60×/1.42 is 0.6 Airy units, below the range of the geometric formula: 0.522 µm lies between the two models.
  const oil = section(575, 1.42, 1.518, 18 / 60);
  near(oil.waveOptical, 0.426, 0.002, "µm");
  near(oil.confocal, 0.688, 0.002, "µm");
  assert.ok(oil.waveOptical < 0.5219 && 0.5219 < oil.confocal);
});

test("dispersion of a G.655.D fibre: Zakrzewski 2021, eq. (2), against the typical values of two pages", () => {
  const printed = (nm: number) => (nm <= 1550 ? (4.955 / 90) * (nm - 1460) - 0.455 : (4.015 / 75) * (nm - 1550) + 4.5);
  const band = run("/fiber-optics/nonzero-dispersion", {});
  near(band.cBandMin, printed(1530), 0.11, "ps/(nm·km)");
  near(band.cBandMax, printed(1565), 0.06, "ps/(nm·km)");
  for (const wavelength of [1460, 1500, 1530, 1550, 1565, 1600, 1625])
    near(run("/fiber-optics/dispersion-shifted", { fiberType: "NZDSF_PLUS", wavelength }).dispersion, printed(wavelength), 0.46, "ps/(nm·km)");
});

test("accumulated dispersion 15 nm from the zero of a dispersion-shifted fibre: Mechels et al. 1997, 10.5 ps/nm", () => {
  // J. Res. Natl. Inst. Stand. Technol. 102, https://doi.org/10.6028/jres.102.023: typical slope 0.070 ps/(nm²·km), 10 km.
  near(run("/fiber-optics/nonzero-dispersion", { wavelength: 1565, dispAt1550: 0, dispSlope: 0.07, length: 10 }).totalDispersion, 10.5, 1e-6, "ps/nm");
});

/** Every ratio site/printed lies between lo and hi, and the extremes are reached to 3 %. */
function ratios(pairs: [number, number][], lo: number, hi: number, label: string) {
  const r = pairs.map(([site, printed]) => site / printed);
  near(Math.min(...r), lo, 0.03 * lo, `${label}, lowest ratio`);
  near(Math.max(...r), hi, 0.03 * hi, `${label}, highest ratio`);
}

test("bend loss of cores of 6 to 25 µm: Schermer and Cole 2007, Fig. 10, beam propagation", () => {
  // Cladding index 1.52 (p. 901), NA 0.1, 1064 nm, effective radius in mm, so the elasto-optic factor is off. dB/m read from the plot to
  // about 5 %. Losses from 0.08 to 3900 dB/m, all within 6 %.
  const points: [number, number, number][] = [
    [3, 6.19, 3920], [3, 9.31, 1260], [3, 12.38, 448], [3, 18.59, 52.4], [3, 24.78, 6.38],
    [4, 6.19, 1390], [4, 9.31, 192], [4, 12.38, 24.8], [4, 18.59, 0.423],
    [6.25, 6.19, 422], [6.25, 9.31, 16.5], [6.25, 12.38, 0.573],
    [12.5, 6.19, 254], [12.5, 9.31, 5.32], [12.5, 12.38, 0.082],
  ];
  const coreIndex = Math.hypot(1.52, 0.1);
  const pairs = points.map(([coreRadius, bendRadius, dB]): [number, number] =>
    [run("/fiber-optics/macro-bending-loss", { bendRadius, wavelength: 1064, coreRadius, coreNA: 0.1, coreIndex, elastoOptic: 0 }).dBPerMetre, dB]);
  ratios(pairs, 0.96, 1.06, "macrobending loss");
  // The bend-insensitive page gives the loss of one turn of the same fibre, for a design radius it accepts.
  for (const [designRadius, radius, dB] of points.filter(([a]) => a < 5)) {
    const turn = run("/fiber-optics/bend-insensitive", { radius, wavelength: 1064, designRadius, designNA: 0.1, coreIndex, elastoOptic: 0 });
    near(turn.designLoss / (2 * Math.PI * radius * 1e-3), dB, 0.065 * dB, `bend-insensitive, ${designRadius} µm, ${radius} mm`);
  }
});

test("bend loss of SMF-28 and of a 25 µm core: Schermer and Cole 2007, Figs. 7 and 8, measured points beside the page", () => {
  // Core radius 4.1 µm, NA 0.117 (p. 902 and Appendix B). Bend radius in mm, dB/m read from the plot to about 5 %. The SMF-28 points scatter
  // because light returns from the coating, which the page leaves out; its index is not printed.
  const smf: [number, [number, number][]][] = [
    [1320, [[5, 275], [7.5, 13.2], [8.73, 3.53], [10, 2.62], [11.24, 0.25]]],
    [1550, [[6.26, 509], [7.5, 89.8], [8.74, 43.4], [10, 30.1], [11.23, 24.4], [12.5, 3.42], [13.74, 1.54], [15, 1], [17.5, 0.121]]],
  ];
  const site = (wavelength: number, bendRadius: number) =>
    run("/fiber-optics/macro-bending-loss", { bendRadius, wavelength, coreRadius: 4.1, coreNA: 0.117, coreIndex: 1.4489 });
  near(site(1320, 10).V, 2.28, 0.005, "V at 1320 nm");
  near(site(1550, 10).V, 1.94, 0.005, "V at 1550 nm");
  const pairs = smf.map(([wavelength, points]) => points.map(([R, dB]): [number, number] => [site(wavelength, R).dBPerMetre, dB]));
  ratios(pairs[0], 0.5, 1.6, "1320 nm");
  ratios(pairs[1], 0.9, 3, "1550 nm");
  // LP01 of a 12.5 µm core, cladding index 1.46, NA 0.06, jacket removed: V is 7.44 and 5.67. Marcuse's formula gives 9 to 180 times too much.
  const thick = (wavelength: number, bendRadius: number) =>
    run("/fiber-optics/macro-bending-loss", { bendRadius, wavelength, coreRadius: 12.5, coreNA: 0.06, coreIndex: Math.hypot(1.46, 0.06) });
  near(thick(633, 16).V, 7.44, 0.01, "V at 633 nm");
  near(thick(830, 16).V, 5.67, 0.01, "V at 830 nm");
  ratios([[thick(633, 12.7).dBPerMetre, 101], [thick(633, 16).dBPerMetre, 25.6], [thick(633, 19.05).dBPerMetre, 2.11],
    [thick(830, 16).dBPerMetre, 182], [thick(830, 19.06).dBPerMetre, 43.6]], 0.7, 1.35, "25 µm core");
});

test("mode-field diameter of SMF-28: Schermer and Cole 2007, Table I, for three numerical apertures", () => {
  const rows: [number, number, number, number][] = [[0.117, 1250, 9.29, 10.66], [0.123, 1320, 8.98, 10.2], [0.128, 1370, 8.75, 9.86]];
  for (const [na, cutoff, at1310, at1550] of rows) {
    const mode = (wavelength: number) => run("/fiber-optics/mode-field-diameter", { wavelength, coreRadius: 4.1, na });
    near(mode(1310).cutoff, cutoff, 5, `cutoff at NA ${na}, nm`);
    near(mode(1310).mfdFit, at1310, 0.01, `1310 nm, NA ${na}, µm`);
    near(mode(1550).mfdFit, at1550, 0.01, `1550 nm, NA ${na}, µm`);
  }
});

test("fused bundles of 3 to 19 pump fibres: Kosterin et al. 2004, pp. 3894 and 3898", () => {
  // 105/125 µm fibres of NA 0.22 into a 105 µm core. Printed taper ratios R, waist over bundle.
  const bundle = (numPumpPorts: number) =>
    run("/fiber-optics/pump-combiner", { numPumpPorts, pumpCore: 105, pumpClad: 125, pumpNA: 0.22, outputDiameter: 105, outputNA: 0.22, signalPort: "no" });
  const rows: [number, number][] = [[3, 0.49], [4, 0.42], [7, 0.317], [19, 0.193]];
  for (const [n, printed] of rows) near(1 / bundle(n).taperRatio, printed, 0.006, `${n} fibres`);
  // Sources that fill the fibre: 0.06 of each of 19 gets through, about one source in all.
  near(19 * 0.06, bundle(19).maxPorts, 0.15, "sources that fit");
});

test("polarization-mode dispersion of a wound fibre: Poole 1989, Fig. 3, measured at 1.05 to 5.5 km", () => {
  // Beat term 2.6 ps/km and coupling 3.3 per metre on the 15 cm spool give 2.6·√(2/(π·3.3 per metre)) = 0.0361 ps/√km.
  const pmdCoeff = 2.6 * Math.sqrt(2 / (Math.PI * 3300));
  near(pmdCoeff, 0.0361, 1e-4, "ps/√km");
  const rows: [number, number, number][] = [[1.05, 0.037, 0.002], [3.39, 0.083, 0.018], [5.5, 0.091, 0.008]];
  for (const [length, measured, tol] of rows)
    near(run("/fiber-optics/polarization-mode-dispersion", { pmdCoeff, length }).meanDgd, measured, tol, `${length} km, ps`);
});

test("evanescent coupler of two polished fibres: Digonnet and Shaw 1982, Figs. 6 to 9", () => {
  // Fig. 6, measured: 3.0 µm core radius, 1.458/1.4551, blocks of 25 cm, 1.15 µm. Core spacing in µm, coupled share in %.
  const measured: [number, number][] = [[8, 68], [9.5, 96], [10, 86], [12, 47], [16, 7]];
  for (const [spacing, percent] of measured) {
    const polished = run("/fiber-optics/side-polished", {
      remainingClad: spacing / 2 - 3, coreDia: 6, wavelength: 1150, n_core: 1.458, n_clad: 1.4551, n_overlay: 1.4551, blockRadius: 25,
    });
    near(polished.coupled, percent, 5, `${spacing} µm, %`);
    const coupler = run("/fiber-optics/fiber-coupler", {
      couplingLength: polished.effectiveLength, coreSpacing: spacing, coreRadius: 3, na: Math.sqrt(1.458 ** 2 - 1.4551 ** 2), coreIndex: 1.458, wavelength: 1150,
    });
    near(coupler.couplingRatio, percent, 5, `${spacing} µm on the coupler page, %`);
  }
  // Figs. 7 to 9: 2.0 µm core radius, 1.460. Wavelength, least core spacing, cladding index, coupled share.
  for (const [wavelength, spacing, n_clad, percent] of [[514.5, 5.24, 1.4569, 70], [632.8, 5.4, 1.4567, 100], [632.8, 4.77, 1.4578, 12]])
    near(run("/fiber-optics/side-polished", {
      remainingClad: spacing / 2 - 2, coreDia: 4, wavelength, n_core: 1.46, n_clad, n_overlay: n_clad, blockRadius: 25,
    }).coupled, percent, 1.5, `${wavelength} nm, ${spacing} µm, %`);
});

test("erbium amplifier pumped at 1480 nm: Giles and Desurvire 1991, Table I, Figs. 4(b) and 5", () => {
  // Core and dopant radius 1.2 µm, index step 0.035. Absorption 1.6 and 2.6 dB/m, gain 0.5 and 3.6 dB/m at 1480 and 1550 nm, 10 ms.
  const common = { coreRadius: 1.2, pumpWavelength: 1480, signalWavelength: 1550, tau: 10 };
  const core = { coreIndex: 1.479, claddingIndex: 1.444, dopantConcentration: 100 };
  const mode = run("/fiber-optics/rare-earth-doped", { ...common, ...core });
  const perMetre = (dB: number) => (dB * Math.LN10) / 10;
  const density = perMetre(2.6) / (3e-25 * mode.overlapSignal);
  const sigma = (dB: number, overlap: number) => perMetre(dB) / (density * overlap) / 1e-25;
  const ions = {
    sigmaAPump: sigma(1.6, mode.overlapPump), sigmaEPump: sigma(0.5, mode.overlapPump), sigmaASignal: 3, sigmaESignal: sigma(3.6, mode.overlapSignal),
  };
  const amplifier = (pumpPower: number, fiberLength: number, inputPower: number) => run("/fiber-optics/fiber-amplifier",
    { ...common, ...ions, dopantConc: density, overlapPump: mode.overlapPump, overlapSignal: mode.overlapSignal, pumpPower, fiberLength, inputPower }).gain;
  const doped = (pumpPower: number, fiberLength: number, signalPower: number) => run("/fiber-optics/rare-earth-doped",
    { ...common, ...core, ...ions, dopantConcentration: (100 * density) / mode.ionDensity, pumpPower, fiberLength, signalPower }).gain;
  // Fig. 5: no amplified spontaneous emission, 50 µW in, best length. Pump in mW, length in m, gain in dB.
  const input = 10 * Math.log10(0.05);
  for (const [pump, length, gain] of [[2, 11.9, 7.5], [3, 15.8, 11.45], [4, 18.8, 14.2]]) {
    near(amplifier(pump, length, input), gain, 0.5, `amplifier, ${pump} mW, dB`);
    near(doped(pump, length, input), gain, 0.5, `doped fibre, ${pump} mW, dB`);
  }
  // Fig. 4(b): with it, 0.03 dB/m of other loss and 100 nW in, 18.8 m. The pages leave both out and are 1.5 to 2.6 dB higher.
  for (const [pump, gain, excess] of [[3, 18.4, 1.5], [4, 24, 2.3], [6, 28.9, 2.5], [10, 32.4, 2.6]]) {
    near(amplifier(pump, 18.8, -40) - gain, excess, 0.3, `amplifier, ${pump} mW, dB`);
    near(doped(pump, 18.8, -40) - gain, excess, 0.3, `doped fibre, ${pump} mW, dB`);
  }
});

test("visibility in dry snow: Rahm et al. 2021, Fig. 5, measured at 0.15 to 2.4 mm/h of water (not counted as a comparison)", () => {
  // Precipitation in mm/h, visibility in km, and what the older dry-snow law on the page gives for it.
  const rows: [number, number, number][] = [
    [0.151, 2.5, 41.5], [0.244, 1.55, 21.4], [0.351, 1.86, 12.9], [0.523, 1.77, 7.45], [0.673, 1.2, 5.26], [0.898, 2, 3.53], [1.8, 1.35, 1.35], [2.44, 1.145, 0.889],
  ];
  const visibility = (snowRate: number, type: string) => run("/free-space-comms/snow-attenuation", { snowRate, type }).visibility;
  for (const [snowRate, , older] of rows) near(visibility(snowRate, "dry-graz"), older, 0.01 * older, `${snowRate} mm/h, km`);
  // The older law is up to 17 times too optimistic in light snow. The disdrometer law stays within a factor of 2.8 both ways,
  // which is the scatter from one snowfall to the next.
  ratios(rows.map(([snowRate, measured]): [number, number] => [visibility(snowRate, "dry"), measured]), 0.463, 2.81, "disdrometer law");
});

test("heat mirror of 18 nm TiO₂, silver and TiO₂ on glass: Fan et al. 1974, Fig. 2, measured", () => {
  const coating = heatMirrorCoating(2.35, 18e-9, 18e-9, 18e-9);
  const pane = (nm: number) => paneResponse(coating, 1.53, nm * 1e-9);
  for (const [nm, T] of [[500, 84], [700, 45], [1000, 18], [2000, 3.5]]) near(100 * pane(nm).T, T, 2.5, `T at ${nm} nm, %`);
  // Measured: 6 % at 500 nm, where the page gives twice that.
  near(100 * pane(500).R, 12.2, 0.1, "R at 500 nm, %");
  near(100 * pane(1000).R, 80, 2.5, "R at 1000 nm, %");
  // 98 ± 1 % reflected at 10 µm.
  near(run("/thin-film/heat-mirror", { nD: 2.35, dOuter: 18, dAg: 18, dInner: 18, nSub: 1.53 }).emittance, 0.02, 0.01, "emittance");
});

test("oscillator in periodically poled lithium niobate: Myers et al. 1995, p. 2112, 26 W measured and 23 W calculated", () => {
  const index = (nm: number) => crystalIndices("linbo3", nm * 1e-9).ne;
  const oscillator = (signalWavelength: number, wPump: number, wSignal: number, cavityLoss: number) => {
    const idler = 1 / (1 / 1064 - 1 / signalWavelength);
    // Their eq. (13) has w_p² + w_s² where the page has 2w².
    return run("/wave-optics/optical-parametric-oscillator", {
      pumpWavelength: 1064, signalWavelength, crystalLength: 15, dEff: 14.4, walkOff: 0, cavityLoss, pumpPower: 60,
      beamRadius: Math.sqrt((wPump ** 2 + wSignal ** 2) / 2), nPump: index(1064), nSignal: index(signalWavelength), nIdler: index(idler),
    });
  };
  const pulsed = oscillator(1670, 47, 63, 7);
  near(pulsed.thresholdPower, 23, 1.5, "calculated, W");
  near(pulsed.thresholdPower, 26, 2, "measured, W");
  near(pulsed.idlerWavelength, 2930, 5, "idler, nm");
  near(pulsed.qpmPeriod, 31, 0.3, "poling period, µm");
  // p. 2114: 34 and 41 µm, 2 % loss, 1.54 µm signal.
  near(oscillator(1540, 34, 41, 2).thresholdPower, 3, 0.5, "about 3 W");
});

test("STED resolution against the depletion intensity: Harke et al. 2008, Fig. 3(b), measured", () => {
  // 735 nm depletion, effective NA 1.36. Saturation factor and full width in nm.
  const width = (stedDepletion: number) => run("/imaging/super-resolution", { na: 1.36, wavelength: 635, stedWavelength: 735, stedDepletion }).sted;
  near(width(0), 232, 2, "confocal, nm");
  for (const [factor, nm] of [[3, 129], [6, 111], [12.5, 82], [18.5, 65], [31, 49], [98, 28], [142, 25]]) near(width(factor), nm, 0.22 * nm, `factor ${factor}, nm`);
});

test("transit-time bandwidth of GaInAs photodiodes: Bowers and Burrus 1987, Fig. 17 and pp. 1340 and 1348, measured (not counted as a comparison)", () => {
  // Electrons 6.5e4 and holes 4.8e4 m/s, relative permittivity 14.1, light through the n side. The page takes the depletion width from the capacitance per area.
  const transit = (micrometres: number) => run("/detectors/photodiode-speed", {
    epsR: 14.1, capacitanceDensity: (8.8541878128 * 14.1) / micrometres, electronVelocity: 6.5e4, velocity: 4.8e4, illuminatedSide: "n", wavelength: 1300, absorptionDepth: 1 / 1.16, diffusionLength: 0,
  }).transitLimit / 1e9;
  // 0.5 µm: 36 GHz, held back by the bias network and "somewhat lower than expected" from the transit time.
  near(transit(0.5), 57.9, 0.1, "GHz");
  // 2.7 µm: 12 GHz with an RC limit near 18 GHz. The mount's inductance raises the measured response; the page has no inductance.
  near(transit(2.7), 9.26, 0.05, "GHz");
});

test("Raman gain of fused silica at 1064 nm: Stegeman et al. 2006, Table 1, (0.9 ± 0.2)e-13 m/W measured", () => {
  // The page's gain is Agrawal's 1e-13 m/W at 1 µm scaled as 1/λ; 1 cm/GW is 1e-11 m/W.
  near(run("/materials/raman-scattering", { material: "fused-silica", pumpWl: 1064 }).gain * 100, 0.9, 0.2, "1e-13 m/W");
});

// H. A. Macleod, Thin-Film Optical Filters, 4th ed. (CRC Press, 2010), https://doi.org/10.1201/9781420073034. Values read
// from a plot say so. "Zone" is the high-reflectance zone of a quarter-wave stack, with half-width Δg in g = λ₀/λ.
const zone = (nH: number, nL: number) => (2 / Math.PI) * Math.asin((nH - nL) / (nH + nL));

test("edge filters: Macleod 2010, Figs. 6.7, 7.8 and 7.15", () => {
  const edge = (nH: number, nL: number, pairs: number, edgeWl: number, extra = {}) => run("/thin-film/edge-filter", { nH, nL, pairs, edgeWl, ...extra });
  // Fig. 6.7, printed: zinc sulfide with cryolite, germanium with zinc sulfide.
  near(edge(2.35, 1.35, 7, 600).zoneHalfWidth, 0.174, 0.0005, "ZnS and cryolite");
  near(edge(4, 2.35, 7, 600).zoneHalfWidth, 0.167, 0.0005, "Ge and ZnS");
  // Fig. 7.15, dashed: 15 periods of 2.3 and 1.56 on 1.52. T = 50 % read at g = 0.87.
  const long = edge(2.3, 1.56, 15, 1000);
  near(long.designWavelength / long.halfPoint, 0.87, 0.003, "g at 50 %");
  // Fig. 7.8: 7 periods of 2.35 and 1.35 at 450 nm. T = 50 % read at 557 nm.
  near(edge(2.35, 1.35, 7, 450 / (1 - zone(2.35, 1.35))).halfPoint, 557, 2, "nm");
});

test("cold mirror and infrared blocking filter of one stack: Macleod 2010, Fig. 7.8", () => {
  // 15 layers of 2.35 and 1.35 on glass. A blocked band that ends where the zone does puts λ₀ at 450 and at 750 nm.
  const stack = { nH: 2.35, nL: 1.35, pairs: 7 };
  const cold = run("/thin-film/cold-mirror", { ...stack, blockFrom: 400, blockTo: 450 / (1 - zone(2.35, 1.35)), passFrom: 625, passTo: 950 });
  const hot = run("/thin-film/ir-blocking", { ...stack, blockFrom: 750 / (1 + zone(2.35, 1.35)), blockTo: 850, passFrom: 400, passTo: 500 });
  assert.deepEqual([cold.layerCount, hot.layerCount], [15, 15]);
  // Read from the plot: T = 50 % at 557 and 623 nm, and at least 93 and 92 % over the transmitted bands.
  near(cold.edgeWavelength, 557, 2, "long-pass, nm");
  near(hot.edgeWavelength, 623, 2, "short-pass, nm");
  near(cold.minTransmittance, 93, 2, "long-pass, lowest T, %");
  near(hot.minTransmittance, 92, 2, "short-pass, lowest T, %");
});

test("band-pass filter of two edge filters on one face: Macleod 2010, Table 8.1 and Fig. 8.2, 482 to 565 nm", () => {
  // 4 periods each of 2.30 and 1.38. Layers of 67.9° and 110.8° at 546 nm are quarter waves at 412 and 672 nm; zone edges drawn at 490
  // and 580 nm. R = 50 % is read at 482 and 565 nm. Three layers of 67.3°, 134.5° and 67.3° match the stacks to the glass (1.52).
  const inputs = { nH: 2.3, nL: 1.38, cutOn: 490, cutOff: 580, pairs: 4 };
  const filter = run("/thin-film/wide-bandpass", { ...inputs, faces: "one" });
  near(filter.frontLambda0, (546 * 67.9) / 90, 2, "long-pass, nm");
  near(filter.backLambda0, (546 * 110.8) / 90, 2, "short-pass, nm");
  near(filter.passbandShort, 482, 3, "short side, nm");
  near(filter.passbandLong, 565, 6, "long side, nm");
  near(filter.width, 83, 8.3, "width, nm");
  // One stack on each face takes half of the lower peak: 24 nm narrower than the book's filter.
  near(run("/thin-film/wide-bandpass", inputs).width, 58.6, 0.2, "on two faces, nm");
});

test("51-layer stack at normal incidence and at 40°: Macleod 2010, p. 293, Figs. 7.29 and 7.30", () => {
  // 25 periods of 2.15 and 1.45 at 1000 nm. T = 50 % read at 889 and 1149 nm; at 40°, 807 and 1088 nm (s), 835 and 1044 nm (p).
  const notch = run("/thin-film/notch-filter", { nH: 2.15, nL: 1.45, notchWl: 1000, pairs: 25 });
  near(notch.notchShort, 889, 5, "short side, nm");
  near(notch.notchLong, 1149, 5, "long side, nm");
  const tilted = run("/thin-film/dichroic", { nH: 2.15, nL: 1.45, numPairs: 25, designWl: 1000, aoi: 40 });
  // The zone is symmetric in g, so its centre is the harmonic mean of the two sides.
  for (const [short, long] of [[807, 1088], [835, 1044]]) near(tilted.centre, 2 / (1 / short + 1 / long), 4, "centre at 40°, nm");
});

test("polarizing beam splitter: Macleod 2010, pp. 427 and 429", () => {
  const splitter = (inputs: Record<string, number>) => run("/polarization/polarizing-beamsplitter", inputs);
  near(splitter({ nH: 2.3, nL: 1.25 }).matchedGlassIndex, 1.55, 0.005, "Banning's glass at 45°");
  near(splitter({ nH: 2.35, nL: 1.35 }).matchedGlassIndex, 1.66, 0.005, "glass at 45°");
  near(splitter({ nH: 2.35, nL: 1.35, nGlass: 1.52 }).matchedAngle, 50.5, 0.15, "angle in glass of 1.52");
  // Seven layers at 510 nm: 1.6 % of p reflected at 50.4°, and "over 30 %" at the band centre when tilted to 55°.
  const seven = { nH: 2.35, nL: 1.35, nGlass: 1.52, pairs: 3, lambda0: 510 };
  near(100 * splitter({ ...seven, angleDeg: 50.4 }).Rp, 1.6, 0.1, "%");
  near(100 * splitter({ ...seven, angleDeg: 55 }).Rp, 32, 2, "tilted, %");
});

test("aluminium under quarter-wave pairs: Macleod 2010, p. 195, calculated and measured", () => {
  const mirror = (nL: number, nH: number, pairs: number) => run("/thin-film/enhanced-aluminum", { nL, nH, pairs, designWl: 550 });
  near(mirror(1.45, 2.4, 1).bareR0, 91.6, 0.1, "bare, %");
  near(mirror(1.45, 2.4, 1).R0, 96.4, 0.4, "one pair, %");
  near(mirror(1.45, 2.4, 2).R0, 99, 0.25, "two pairs, %");
  // Jenkins measured more than 99 % over most of a 280 nm band with six layers of cryolite and zinc sulfide.
  assert.ok(mirror(1.35, 2.35, 3).R0 > 99);
});

test("aluminium under one dielectric layer: Macleod 2010, Table 5.1", () => {
  // Index 0.82 − 5.99i. Reflectance in %, layer thickness in full waves.
  const R = (nDielectric: number, waves: number) => 100 * (1 - run("/thin-film/metal-dielectric", {
    nMetal: 0.82, kMetal: 5.99, nDielectric, dDielectric: (waves * 550) / nDielectric, dMetal: 300,
  }).absorptance);
  for (const [n, waves, percent] of [[1.45, 0, 91.63], [1.45, 0.2128, 83.64], [1.45, 0.4628, 91.86], [2.3, 0.1925, 65.9], [2.3, 0.4425, 92.44]])
    near(R(n, waves), percent, 0.01, `${n}, ${waves} waves, %`);
});

test("one quarter wave as a beam splitter: Macleod 2010, p. 202 and Fig. 5.11", () => {
  // At 45°: 46 and 18.5 % for s and p with an index of 2.35, 42.3 and 15.8 % with 2.25 (read from the axis).
  const film = (nFilm: number) => 100 * run("/thin-film/spectrophotometry", {
    nFilm, kFilm: 0, nSub: 1.52, thickness: 550 / (4 * Math.sqrt(nFilm ** 2 - 0.5)), angleDeg: 45,
  }).R;
  near(film(2.35), (46 + 18.5) / 2, 0.3, "ZnS, %");
  near(film(2.25), (42.3 + 15.8) / 2, 0.4, "CeO₂, %");
  // "Within 1.5 %" of the value at normal incidence, which is all the other page gives.
  near(run("/thin-film/beamsplitter", { nH: 2.35, nL: 1.35 }).stackH, (46 + 18.5) / 2, 1.5, "normal incidence, %");
});

test("filters with one cavity: Macleod 2010, eqs. (8.23) and (8.24)", () => {
  // Five high-index layers in each mirror, 2.35 and 1.35, air on both sides. Half-width in nm at 1000 nm.
  const width = (spacerN: number) => run("/thin-film/bandpass-filter", { nH: 2.35, nL: 1.35, nSub: 1, spacerN, centerWl: 1000, cavityPairs: 5, cavities: 1 }).fwhm;
  // High-index cavity of the first order; with a low-index spacer the L layers beside it make a cavity of the second order.
  near(width(2.35), (1000 * 4 * 1.35 ** 10) / (Math.PI * 2.35 ** 11) / 2.35, 0.005, "high");
  near(width(1.35), (1000 * 4 * 1.35 ** 9) / (2 * Math.PI * 2.35 ** 10) / (1 + 1.35 / 2), 0.005, "low");
});

test("filter with six cavities: Macleod 2010, Fig. 8.22", () => {
  const filter = run("/thin-film/narrow-bandpass", { nH: 2.35, nL: 1.35, nSub: 1.52, spacerN: 2.35, centerWl: 1000, mirrorPairs: 3, cavities: 6 });
  // Seven high- and low-index layers, five times fifteen, then seven, with six pairs of touching H layers.
  assert.equal(filter.layerCount, 7 + 5 * 15 + 7 - 6);
  // The plot crosses 50 % at 995.0 and 1005.0 nm. Its ripple dips to 50 % at 996.0 and 1004.1 nm, and the page ends the band there.
  near(filter.passbandShort, 996, 0.2, "nm");
  near(filter.passbandLong, 1004.1, 0.2, "nm");
  near(filter.fwhm / 10, 0.79, 0.01, "share of the printed width");
});

test("two-wavelength antireflection coating: Macleod 2010, Fig. 4.56, quarter waves at 707 nm", () => {
  const coating = run("/thin-film/dual-band-ar", { wl1: 530, wl2: 1060, n1: 1.38, n2: 1.585, n3: 1.82, nSub: 1.52 });
  for (const [d, n] of [[coating.d1, 1.38], [coating.d2, 1.585], [coating.d3, 1.82]]) near(d, 707 / (4 * n), 0.6, `index ${n}, nm`);
  // R = 1 % read at g = 1.427, 1.25, 0.752 and 0.588.
  for (const [nm, g] of [[coating.band1Low, 1.427], [coating.band1High, 1.25], [coating.band2Low, 0.752], [coating.band2High, 0.588]])
    near(nm, 707 / g, 0.01 * nm, `g = ${g}, nm`);
});

test("graded germanium to magnesium fluoride on germanium: Macleod 2010, Fig. 4.65 and p. 181, measured", () => {
  // 1.2 µm from 4.0 to 1.35, on both faces of a plate: T = (1 − R)/(1 + R). Uncoated, 0.47.
  const plate = (designWl: number) => {
    const R = run("/thin-film/gradient-index", { nSub: 4, nSurface: 1.35, thickness: 1200, designWl }).reflectance / 100;
    return (1 - R) / (1 + R);
  };
  near(plate(10000), 0.66, 0.02, "10 µm");
  for (const [nm, T] of [[3000, 0.91], [4000, 1], [6000, 0.94], [8000, 0.82]]) near(plate(nm), T, 0.09, `${nm / 1000} µm`);
});

test("filter wavelength against temperature and moisture: Macleod 2010, pp. 397 and 578, measured", () => {
  // Optical thickness of zinc sulfide and cryolite films: 4.8e-5 and 3.1e-5 per °C, entered as the index change of a film that keeps its thickness.
  const filter = run("/thin-film/environmental-stability", {
    nH: 2.35, nL: 1.35, designWl: 500, tempC: 26, dndtH: 48 * 2.35, dndtL: 31 * 1.35, cteH: 0, cteL: 0, cteSub: 0, nuH: 0, nuL: 0, pH: 0.9, pL: 0.9,
  });
  // Filters measured from −60 to 60 °C moved by 0.01 to 0.03 nm per °C.
  near(filter.shiftHot, 0.02, 0.01, "nm per °C");
  // Drift in moist air: as high as 10 nm in the visible, sometimes more. Films are 0.8 to 0.95 dense; 0.9 taken here.
  near(filter.shiftWet, 10, 1, "nm");
});

// W. Koechner, Solid-State Laser Engineering, 6th ed. (Springer, 2006), https://doi.org/10.1007/0-387-29338-8, and
// J. R. Janesick, Photon Transfer (SPIE Press, 2007), https://doi.org/10.1117/3.725073. Values read from a plot say so.
test("Q-switched Nd:YAG laser: Koechner 2006, p. 492, worked example", () => {
  // 5 mm beam, 30 cm resonator, round-trip loss 5 % (the page takes it per pass), 2g₀l = 35.4 × 0.05.
  const laser = run("/wave-optics/q-switched-laser", {
    pump: "gain", g0l: (35.4 * 0.05) / 2, internalLoss: 100 * (1 - Math.exp(-0.025)), R_oc: 0.65, modeDiameter: 5, cavityLength: 300, n_rod: 1,
  });
  near(laser.pulseEnergy, 100, 1.5, "mJ");
  near(laser.optimumReflectance, 0.65, 0.005, "best coupler");
  near(laser.pulseWidthEstimate, 11, 0.5, "ns, energy over peak power, as in the book");
  near(laser.cavityPeakPower, 9000, 500, "kW");
  // The full pulse shape gives a narrower half-maximum width than the book's estimate.
  near(laser.pulseWidthFwhm / 11, 0.84, 0.02, "FWHM over the estimate");
});

test("diode-pumped Nd:YAG rods: Koechner 2006, pp. 139–147, measured (not counted as a comparison)", () => {
  // 20 mm rod, pumped area 0.07 cm², 50 cm mirror and flat 90 % coupler 12 cm apart, round-trip loss 1.5 %, 200 µs pulses, Table 3.1.
  const rod = (mJ: number) => run("/wave-optics/solid-state-laser-resonator", {
    crystalLength: 20, crystalDiameter: 20 * Math.sqrt(0.07 / Math.PI), pump: mJ / 0.2, etaP: 0.99 * 0.91 * 0.95 * 0.95,
    R1: 500, R2: 0, L_cav: 120, R_oc: 0.9, R_hr: 1, alpha_c: 0.015 / 4,
  });
  near(rod(50).slopeEfficiency, 54, 0.5, "slope, %. The book fitted its beam overlap to it");
  near(rod(50).smallSignalGain, 15e-3 * 50, 0.02, "g₀l, eq. (3.88)");
  // Threshold 5.8 mJ measured. The page assumes a steady state, so its output is about 1 mJ high throughout. Points read from Fig. 3.24.
  // An evenly pumped rod still filling during the pulse starts at t = −τ ln(1 − P_th/P) and needs P_th/(1 − e^(−200/230)) = 6.8 mJ: below
  // the measured output throughout. The measurements lie between the two; the pump light had a hot spot inside the rod (Fig. 3.23).
  near(rod(50).thresholdPump * 0.2, 3.96, 0.01, "threshold, mJ");
  // Pumped with, measured output and output here, mJ.
  const rows: [number, number, number][] = [
    [8.9, 2.1, 2.67], [17.8, 6.3, 7.48], [26.3, 11, 12.08], [34.6, 15.3, 16.56], [43.8, 20.6, 21.54], [48.3, 23.1, 23.97], [53, 25.6, 26.51],
  ];
  for (const [mJ, measured, site] of rows) {
    near(rod(mJ).outputPower * 0.2, site, 0.01, `output at ${mJ} mJ, mJ`);
    const start = -230 * Math.log(1 - (rod(mJ).thresholdPump * 0.2) / mJ); // µs
    assert.ok(site > measured && site * (1 - start / 200) < measured, `${mJ} mJ: measured output between the two`);
  }
  near(rod(50).thresholdPump * 0.2 / (1 - Math.exp(-200 / 230)), 6.8, 0.05, "threshold with the filling counted, mJ");
});

test("Yb:YAG thin-disk laser: measured by Beil et al. 2010, Opt. Express 18, 20712, Fig. 4", () => {
  // 24 pump passes, pump spot 1.2 mm, resonator with the disk as end mirror, output at 1030 nm (p. 20717). Printed: σ_e 2.14 and 2.59,
  // σ_ap 0.82 at 941 nm for Yb:YAG, 965 µs for Yb:LuAG, 951 µs for Yb:YAG, 1.42e22 cm⁻³ sites in LuAG. Read from Fig. 1: σ_a, σ_ep and
  // σ_ap of Yb:LuAG at its pump wavelength. The output is read from the plots, to about 0.2 W and 0.2 %.
  const setup = { pumpSpotDiameter: 1.2, numPasses: 24, laserPasses: 2, wavelength: 1030 };
  const LuAG = { ...setup, Yb_concentration: (10 * 1.42) / 1.38, pumpWavelength: 938, sigmaE: 2.59, sigmaA: 0.14, sigmaAP: 0.66, sigmaEP: 0.12, tau: 0.965 };
  const YAG = { ...setup, diskThickness: 175, Yb_concentration: 10, pumpWavelength: 941, sigmaE: 2.14, sigmaA: 0.12, sigmaAP: 0.82, sigmaEP: 0.17, tau: 0.951, R_oc: 0.97 };
  const laser = (inputs: Record<string, number>) => run("/wave-optics/thin-disk-laser", inputs);

  // Loss and collected share of the pump light come from another disk in the same resonator: Yb:LuAG, 220 µm, slope against the
  // transmittance of the coupler (Fig. 4b), all seven points, least squares.
  const series = [[0.39, 55.8], [0.84, 67.4], [1.2, 70.5], [2.15, 72], [2.71, 71.2], [3.35, 70.8], [4, 67.1]];
  let best = { error: Infinity, loss: 0, overlap: 0 };
  for (let i = 0; i <= 100; i++) {
    const loss = i * 0.004;
    const full = series.map(([T]) => laser({ ...LuAG, diskThickness: 220, R_oc: 1 - T / 100, loss, overlap: 100 }).slopeEfficiency);
    const share = series.reduce((s, [, slope], j) => s + full[j] * slope, 0) / full.reduce((s, x) => s + x * x, 0);
    const error = series.reduce((s, [, slope], j) => s + (slope - share * full[j]) ** 2, 0);
    if (error < best.error) best = { error, loss, overlap: 100 * share };
  }
  near(best.loss, 0.104, 0.005, "loss per round trip, %");
  near(best.overlap, 81.9, 0.2, "share of the pump light, %");

  // The Yb:YAG disk (Fig. 4a) was not used above: incident pump and measured output, W.
  const { loss, overlap } = best;
  for (const [pump, measured] of [[10.46, 3.73], [19.45, 9.86], [22.1, 11.8], [26.2, 14.7], [30.3, 17.6], [33, 19.7], [35.75, 21.6], [39.8, 24.8]])
    near(laser({ ...YAG, loss, overlap, pump }).outputPower, measured, 0.03 * measured, `Yb:YAG, output at ${pump} W`);
  near(laser({ ...YAG, loss, overlap }).slopeEfficiency, 73, 2.1, "Yb:YAG, slope, %");
  // Yb:LuAG of 170 µm, the third disk.
  near(laser({ ...LuAG, diskThickness: 170, R_oc: 0.97, loss, overlap, pump: 40.4 }).outputPower, 25.2, 0.6, "Yb:LuAG 170 µm, output at 40.4 W");
  near(laser({ ...LuAG, diskThickness: 170, R_oc: 0.97, loss, overlap }).slopeEfficiency, 71, 1.6, "Yb:LuAG 170 µm, slope, %");
  // With all of the pump light collected the output would be a fifth too high.
  near(laser({ ...YAG, loss, overlap: 100, pump: 39.8 }).outputPower / 24.8, 1.2, 0.01, "all pump light collected");
  // The same share from the total efficiency of 71 % in Deppe et al. 2015, arXiv:1508.03489: 24 passes, more than 99 % absorbed, λ_p/λ about 0.9.
  near(0.71 / (0.9 * 0.99), 0.8, 0.005, "share in Deppe et al. 2015");
});

test("Yb:YAG thin-disk laser, not counted: two disks of Jo et al. 2026, arXiv:2606.21798, whose loss was not measured", () => {
  // Table B1 and sections 3 and 4: 969 nm pump, 32 passes, radius 1.394 mm; V-shaped resonator, so the light meets the disk four times
  // per round trip; coupler of 5 %, cavity and end mirror 0.1 % each; pump mirrors 99.9 %; 0.95 ms. The mirror values are assumed there.
  // Outputs and leftover pump from the data of Figs. 2 and 3, doi:10.5281/zenodo.22023448. Cross-sections on a straight line between
  // the printed values at 27 and 100 °C, at the printed disk temperature of 9.29 K per kW/cm² + 290.14 K.
  const radius = 0.1394; // cm
  const incident = (intensity: number) => 1e3 * intensity * Math.PI * radius ** 2;
  const disk = (thickness: number, density: number, intensity: number, leftoverPump: number, overlap = 100) => {
    const share = (9.29 * intensity + 290.14 - 273.15 - 27) / (100 - 27);
    const at = (cold: number, hot: number) => cold + (hot - cold) * share; // 1e-20 cm²
    return run("/wave-optics/thin-disk-laser", {
      diskThickness: thickness, Yb_concentration: density / 1.38, pumpSpotDiameter: 20 * radius, numPasses: 32, laserPasses: 4,
      pumpReflectivity: 0.999, leftoverPump, pump: incident(intensity), R_oc: 0.95, loss: 0.2, overlap,
      wavelength: 1030, pumpWavelength: 969, tau: 0.95,
      sigmaAP: at(0.754, 0.511), sigmaEP: at(0.688, 0.466), sigmaA: at(0.125, 0.153), sigmaE: at(2.15, 1.49),
    });
  };
  // Pump in kW/cm², leftover pump in %, measured output in W, output here in % of it.
  const disks: [number, number, number[][]][] = [
    [189, 11.07, [[1.032, 6.52, 29.21], [1.319, 5.99, 42.55], [1.891, 4.84, 69.34], [2.464, 4.07, 98.84], [3.036, 4.09, 127.74], [3.608, 4.2, 156.14], [4.467, 4.56, 198.59]]],
    [215, 9.69, [[1.03, 4.65, 26.39], [1.32, 4.18, 39.54], [1.89, 3.37, 65.03], [2.46, 2.52, 94.63], [3.04, 2.23, 123.73], [3.61, 2.22, 152.53], [4.47, 2.43, 193.87]]],
  ];
  const excess = disks.map(([thickness, density, points]) => points.map(([intensity, leftover, measured]) => {
    return 100 * (disk(thickness, density, intensity, leftover).outputPower / measured - 1);
  }));
  const collected80 = disks.map(([thickness, density, points]) => points.map(([intensity, leftover, measured]) =>
    100 * (disk(thickness, density, intensity, leftover, 80).outputPower / measured - 1)));
  for (const x of excess[0]) near(x, 5.3, 2.8, "first disk, all pump light collected, % above the measurement");
  for (const x of excess[1]) near(x, 14, 5, "second disk, all pump light collected, % above the measurement");
  for (const x of collected80[0]) near(x, -16, 2.2, "first disk, 80 % collected, % from the measurement");
  for (const x of collected80[1]) near(x, -8.8, 3.9, "second disk, 80 % collected, % from the measurement");

  // The calculation in that paper, at 2, 3 and 5 kW/cm²: nearly the same output for both disks. It adds up the pump light after each
  // pass (Eq. 7), so the share x/(eˣ − 1) of the absorbed light is counted, x = α d. With that share here too, the two agree.
  // Absorption per pass from the same data.
  const calculated = [
    [189, 11.07, 2, 3.919, 0.1012, 73.784], [189, 11.07, 3, 3.391, 0.1058, 123.532], [189, 11.07, 5, 3.077, 0.1088, 222.546],
    [215, 9.69, 2, 3.98, 0.1146, 73.701], [215, 9.69, 3, 3.446, 0.1197, 123.249], [215, 9.69, 5, 3.13, 0.1232, 221.59],
  ];
  for (const [thickness, density, intensity, leftover, x, paper] of calculated) {
    const here = disk(thickness, density, intensity, leftover);
    const counted = x / Math.expm1(x);
    near((here.slopeEfficiency / 100) * (incident(intensity) * counted - here.thresholdPump), paper, 0.035 * paper, `${thickness} µm at ${intensity} kW/cm², calculated there`);
  }
});

test("laser output against coupler reflectance: Koechner 2006, Fig. 3.32, measured on Nd:YAG", () => {
  // g₀l = 1.4 and a round-trip loss of 0.03. Output relative to that at R = 0.8, read from the plot (260 mJ).
  const dB = 10 / Math.LN10;
  const output = (R: number) => run("/fiber-optics/fiber-laser", { smallSignalGain: 1.4 * dB, cavityLoss: 0.03 * dB, outputCoupling: 100 * (1 - R) }).couplerOutput;
  for (const [R, mJ] of [[0.5, 200], [0.67, 235], [0.85, 253], [0.9, 250]]) near(output(R) / output(0.8), mJ / 260, 0.13, `R = ${R}`);
  // At R = 0.25 the laser gave 97 mJ, but the page, like the book's own curve (about 155 of 240 mJ), expects much more.
  near(output(0.25) / output(0.8), 155 / 240, 0.05, "R = 0.25, calculated curve");
  near(run("/fiber-optics/fiber-laser", { smallSignalGain: 1.4 * dB, cavityLoss: 0.03 * dB }).optimumCoupling, 20, 4, "best coupler, %");
});

test("mode of a holmium-doped fibre: Le Gouët 2020, p. 22308", () => {
  // https://doi.org/10.1364/OE.394011. Core 8 µm, NA 0.17, 1950 nm.
  near(run("/fiber-optics/fiber-laser", { coreDiameter: 8, NA: 0.17, laserWavelength: 1950 }).modeFieldDiameter, 9.4, 0.2, "µm");
});

test("glass slab cooled on two faces: Koechner 2006, p. 458, worked example", () => {
  // 2 W/cm³ of heat in a slab 1 cm thick with a conductivity of 0.01 W/(cm K).
  const slab = run("/wave-optics/slab-laser", { slabWidth: 100, slabHeight: 10, slabLength: 100, kappa: 1, pump: 250, heatFraction: 0.8 });
  near(slab.heatDensity, 2, 1e-9, "W/cm³");
  near(slab.centreRise, 25, 0.01, "K");
});

test("noise of a camera against its signal: Janesick 2007, pp. 56 and 179, measured and calculated", () => {
  const noise = (en: number, gain: number, DN: number) => run("/detectors/amplifier-noise", { en, gain, signal: DN * gain }).totalNoise / gain;
  // Example 5.2: 1.5 e⁻/DN and 5 DN of read noise. Signal and noise of the difference of two frames, in DN.
  for (const [DN, sigma] of [[18.2, 6.15], [47.9, 7.93], [126, 10.5], [331, 15.7], [871, 24.6], [2290, 38.3], [6030, 64.1], [15800, 102]])
    near(noise(7.5, 1.5, DN), sigma, 0.06 * sigma, `${DN} DN`);
  // Table 11.2 leaves out the rounding of the converter, which the page adds as 1/√12 DN.
  for (const [gain, DN, sigma] of [[2, 1, 1.2247], [2, 10, 2.4495], [10, 5, 0.7348], [100, 10, 0.3169]])
    near(Math.sqrt(noise(2, gain, DN) ** 2 - 1 / 12), sigma, 1e-4, `${gain} e⁻/DN, ${DN} DN`);
});

test("dark current in a pixel: Janesick 2007, examples 11.3 and 11.4", () => {
  // 178.3 e⁻/s for 0.08 s at 0 °C: 14.2 e⁻ with a noise of 3.77 e⁻.
  const dark = { darkCurrent: 178.3, exposureTime: 0.08 };
  near(run("/detectors/readout-noise", { ...dark, readNoise: 5 }).darkElectrons, 14.2, 0.1, "e⁻");
  near(run("/detectors/temporal-noise", { ...dark, readNoise: 5 }).darkShotNoise, 3.77, 0.01, "e⁻");
  // Fig. 11.4: noise floor in DN at 1.5 e⁻/DN with 3.33 DN of read noise, read from the plot. Dark current from eq. (11.16), 0.5 nA/cm² and 8 µm pixels.
  for (const [celsius, DN] of [[50, 21], [40, 14.7], [30, 10.2], [20, 7.2], [10, 5.4]]) {
    const T = celsius + 273, gap = 1.1557 - (7.021e-4 * T * T) / (1108 + T);
    const darkCurrent = 2.55e15 * 64e-8 * 0.5 * T ** 1.5 * Math.exp(-gap / (2 * 8.62e-5 * T));
    near(run("/detectors/readout-noise", { darkCurrent, exposureTime: 0.08, readNoise: 5 }).noiseFloor / 1.5, DN, 0.04 * DN, `${celsius} °C`);
  }
});

test("reset noise of a pixel: Janesick 2007, example 11.2", () => {
  // 1 µV per electron at 300 K is 0.16 pF: 1.6e-4 V.
  near(run("/detectors/bandwidth", { capacitance: 0.16, temperature: 300 }).kTC * 1e4, 1.6, 0.02, "1e-4 V");
});

test("brightness behind the middle of a slit: Hecht 2002, p. 501, Table 10.2", () => {
  // Fresnel integrals C(w) and S(w) as printed. On the axis of a slit from −w to w, I/I₀ = 2(C² + S²).
  // 500 nm at 4 m, as in the example on that page, where w = 1 is a half-width of 1 mm.
  for (const [w, C, S] of [[0.3, 0.2994, 0.0141], [0.5, 0.4923, 0.0647], [1, 0.7799, 0.4383], [1.2, 0.7154, 0.6234], [1.5, 0.4453, 0.6975],
    [1.9, 0.3944, 0.3734], [2.3, 0.6266, 0.5531], [3, 0.6058, 0.4963], [5, 0.5637, 0.4992]]) {
    const slit = run("/wave-optics/diffraction-integral", { aperture: "slit", wavelength: 500, propDist: 4000, apertureSize: 1000 * w });
    near(slit.onAxis, 2 * (C * C + S * S), 5e-4, `w = ${w}`);
  }
});

test("contrast of a defocused lens: Born and Wolf 1980, p. 486, Fig. 9.13", () => {
  // After Hopkins 1955. The number m on a curve is a wavefront error of m/π wavelengths at the edge; s runs from 0 to 2 at the cutoff.
  const otf = (m: number, s: number) =>
    run("/imaging/mtf", { na: 0.8, wavelength: 550, n: 1, defocus: (2 * 0.55 * m) / (Math.PI * 0.64), nu: s / 2 }).otfParaxial;
  // Read from the plot.
  for (const [m, s, value] of [[0, 0.5, 0.69], [0, 1, 0.39], [1, 0.5, 0.5], [1, 1, 0.24], [1, 1.5, 0.115], [2, 0.5, 0.19], [2, 1, 0.005],
    [3, 0.5, -0.05], [3, 1, -0.025], [4, 0.1, 0.69], [4, 0.2, 0.26], [4, 0.3, -0.01], [4, 0.4, -0.07], [4, 0.5, -0.055], [4, 1, 0.025],
    [5, 0.1, 0.57], [5, 0.2, 0.06], [6, 0.1, 0.46], [6, 0.2, -0.065], [8, 0.1, 0.2], [8, 0.2, -0.085], [12, 0.1, -0.09]])
    near(otf(m, s), value, 0.025, `m = ${m}, s = ${s}`);
});

test("excess noise of a silicon avalanche photodiode: Saleh and Teich 1991, p. 681, example 17.5-2", () => {
  // https://doi.org/10.1002/0471213748. Gain 100 and k = 0.1. The bias only sets the gain here: 1/(1 − V/V_br) with n = 1.
  const apd = run("/detectors/avalanche-gain", { breakdownVoltage: 1000, biasVoltage: 990, n: 1, ionizationRatio: 0.1 });
  near(apd.gain, 100, 1e-6, "gain");
  near(apd.excessNoise, 11.8, 0.05, "excess noise factor");
});

test("dispersion of silica fibre: Saleh and Teich 1991, pp. 301 and 879, example 8.3-2 and Table 22.1-1", () => {
  const link = (inputs: Record<string, number | string>) => run("/fiber-optics/fiber-bandwidth", inputs);
  near(link({ wavelength: 1550 }).dispersion, 17, 0.5, "1550 nm, ps/(nm km)");
  near(link({ wavelength: 1312 }).dispersion, 0, 0.2, "1312 nm, ps/(nm km)");
  // −80 is for silica itself. The page has only multimode fibre at 870 nm and uses the upper limit of its slope, which gives −95.
  near(link({ fiberType: "OM3", wavelength: 870 }).dispersion, -80, 15, "870 nm, ps/(nm km)");
  // 2 nm of linewidth over 100 km, near 1.3 µm where the dispersion is 1 ps/(nm km), which is 1321 nm on the page: 0.2 ns.
  const laser = link({ length: 100, wavelength: 1321, sourceLinewidth: 2 });
  near(laser.dispersion, 1, 0.01, "1321 nm, ps/(nm km)");
  near(laser.chromaticWidth / 1000, 0.2, 0.005, "ns");
});

test("one sheet of polarizer from two readings of a pair: US patent 4,591,512 (1986), table in columns 5 and 6", () => {
  // Measured photopic transmittance in %: one sheet, two with axes parallel, two crossed. A and B are commercial films, C is the patent's.
  // The two pair readings give k₁ and k₂, and so the two absorption inputs. The reading of one sheet is the test.
  const face = 0.04; // n = 1.5
  const absorbed = (k: number) => {
    const b = (1 - face) ** 2, a = face ** 2 * k;
    return -Math.log((Math.sqrt(b * b + 4 * a * k) - b) / (2 * a));
  };
  for (const [name, single, parallel, crossed] of [["A", 38.2, 29.3, 0.0015], ["B", 41.8, 34.5, 0.67], ["C", 41.8, 35, 0.0014]] as const) {
    const sum = Math.sqrt((2 * parallel + 2 * crossed) / 100), difference = Math.sqrt((2 * parallel - 2 * crossed) / 100);
    const pass = absorbed((sum + difference) / 2), block = absorbed((sum - difference) / 2);
    const sheet = run("/polarization/polymer-polarizer", { thickness: 25, absorptionCoeff: block / 25, dichroicRatio: block / pass, n: 1.5 });
    near(100 * sheet.parallel, parallel, 1e-6, `${name}, parallel pair, %`);
    near(10 ** (2 + sheet.log10Crossed), crossed, 1e-6, `${name}, crossed pair, %`);
    near(100 * sheet.single, single, 0.15, `${name}, one sheet, %`);
  }
  // "Approximately 46 %" for a perfect sheet in air. Here 1 % is absorbed along one axis and 99.3 % along the other.
  near(100 * run("/polarization/polymer-polarizer", { thickness: 10, absorptionCoeff: 0.5, dichroicRatio: 500, n: 1.5 }).single, 46, 0.5, "%");
});

test("photons absorbed per quantum dot: Noh et al. 2025, Nat. Commun. 16, 2952, text to Fig. 4a", () => {
  // https://doi.org/10.1038/s41467-025-58066-0. Cross-section 5.6e-16 cm² at 1.2 eV, 0.065 to 1.30 mJ/cm²: 0.19 to 3.8 photons per dot.
  const epsilonPump = (5.6e-16 * 6.02214076e23) / (1000 * Math.LN10), pumpWavelength = 1239.84198 / 1.2;
  for (const [fluence, photons] of [[65, 0.19], [1300, 3.8]]) {
    const pump = run("/spectroscopy/pump-probe", { pumpWavelength, fluence, epsilonPump });
    near(pump.crossSection * 1e16, 5.6, 1e-3, "1e-16 cm²");
    near(pump.frontFaceFraction / 100, photons, 0.02 * photons, `${fluence} µJ/cm²`);
  }
});

test("largest current of a streak tube: Lerche et al. 2004, Proc. SPIE 5210, 1, section 3.1", () => {
  // https://doi.org/10.1117/12.508397, read as report UCRL-JC-151480. Photocathode and grid 7 mm apart: 0.59 and 0.43 A/cm².
  for (const [anodeVoltage, limit] of [[2500, 0.59], [2000, 0.43]])
    near(run("/detectors/vacuum-photodiode", { anodeVoltage, gap: 7, cathodeArea: 100 }).spaceChargeLimit, limit, 0.006, `${anodeVoltage} V, A/cm²`);
});

test("lens in front of a rod fibre: Liu et al. 2023, Micromachines 14, 450, sections 2.2 and 3", () => {
  // https://doi.org/10.3390/mi14020450. 1030 nm, waist 0.4 mm to 32.5 µm (mode field 65 µm) with a 77 mm lens.
  // Printed: 900 mm before the lens and 82.33 mm after it. The measured transmittance is also highest at 900 mm, in steps of 200 mm.
  const lens = run("/wave-optics/mode-matching", { wavelength: 1030, w1: 400, w2: 32.5, f: 77, d: 900 + 82.33 });
  near(lens.yourLensDistance, 900, 1, "mm, the 77 mm lens");
  // The lens that fits this spacing exactly is 77.6 mm, 899.3 mm from one waist and 83.1 mm from the other.
  near(lens.matchingFocalLength, 77, 0.7, "mm");
  near(lens.lensToInputWaist, 900, 1, "mm");
  near(lens.lensToTargetWaist, 82.33, 0.8, "mm");
});

// ANSI Z136.1-2007, Appendix B (informative). Since replaced by later editions; only results whose limits are the same in ICNIRP 2013 are
// compared. The standard takes beam sizes and divergences at 1/e, √2 smaller than the pages' 1/e².
test("hazard distance of 5 mW visible: ANSI Z136.1-2007, example 40 (p. 156), 13.9 m", () => {
  // 5 mm, 1 mrad, 0.25 s, power through 7 mm (Eq. B53). The example rounds the limit to 1 mW; 0.98 mW here gives 14.1 m.
  const beam = { wavelength: 633, beamDia: 5 * Math.SQRT2 };
  near(run("/laser-safety/nohd", { ...beam, power: 5, exposure: 0.25, divergence: Math.SQRT2 }).nohd, 13.9, 0.3, "m");
  near(run("/free-space-comms/eye-safety-fso", { ...beam, txPower: 5, exposureTime: 0.25, beamDivergence: Math.SQRT2 }).nohd, 13.9, 0.3, "m");
});

test("lens on a laser and its diffuse reflection: ANSI Z136.1-2007, examples 54 and 55 (pp. 169–171)", () => {
  // Nd:YAG handpiece, 50 W, 1 cm on a 10 cm lens: 11.3 m from the focus, and 53.5 cm from a surface of reflectance 0.9.
  // CO₂ cutter, 1 kW, 2.5 cm on a 12.5 cm lens: 5.65 m, and √637 = 25 cm at reflectance 0.2. Both for 10 s.
  for (const [watts, wavelength, cm, focalLength, percent, direct, diffuse] of [[50, 1064, 1, 100, 90, 11.3, 53.5], [1000, 10600, 2.5, 125, 20, 5.65, 25.2]]) {
    near(run("/laser-safety/medical-laser-safety", { power: watts * 1000, wavelength, beamDia: 10 * cm * Math.SQRT2, focalLength, eyeExposure: 10 }).nohd, direct, 0.05, "m, lens");
    const surface = run("/laser-safety/industrial-laser-safety", { power: watts, wavelength, materialReflectivity: percent, exposureTime: 10 });
    near(100 * surface.diffuseDistance, diffuse, 0.1, "cm, surface");
  }
});

test("open fibre end at 1550 nm: IEC 60825-2:2004 with A1:2007, Table D.1 and note 3, 136 and 197 mW at 100 mm", () => {
  // The largest power that is still within the limit 100 mm from a fibre of 11 or 9.1 µm mode field. The table rounds the limit to 10 mW
  // through 3.5 mm; 9.62 mW here gives 102 mm.
  for (const [power, fiberCoreDia] of [[136, 11], [197, 9.1]])
    near(1000 * run("/laser-safety/fiber-laser-safety", { power, wavelength: 1550, fiberCoreDia, attenuation: 0, exposureTime: 100 }).nohd, 100, 2.5, "mm");
});

test("fibre loops as λ/4 and λ/2 plates: Lefevre 1980, Electron. Lett. 16, 778, p. 779, one and two turns of 0.85 cm", () => {
  // https://doi.org/10.1049/el:19800552. Built at 633 nm with a fibre of 40 µm radius.
  const loops = run("/fiber-optics/polarization-controller", { wavelength: 633, claddingDiameter: 80, loopDiameter: 17, loops1: 1, loops2: 2, loops3: 1 });
  near(loops.retardance1, 0.25, 0.003, "waves, one turn");
  near(loops.retardance2, 0.5, 0.005, "waves, two turns");
  near(loops.dQuarter / 20, 0.85, 0.01, "cm, radius for λ/4");
});

test("offset and tilt of two single-mode fibres: Marcuse 1977, Bell Syst. Tech. J. 56, 703, pp. 715–716", () => {
  // https://doi.org/10.1002/j.1538-7305.1977.tb00534.x. 1 µm, index 1.457, mode radius 4.56 µm, fibres touching in the same index.
  const joint = { wavelength: 1000, fiberCoreDiam: 9.12, refractiveIndex: 1.457, gapIndex: 1.457, numConnectors: 1, gapDistance: 0 };
  for (const [offset, tilt, transmission] of [[1.5, 0, 0.9], [4.56, 0, 0.368], [0, 0.91, 0.9], [0, 2.7, 0.368]]) {
    const loss = run("/fiber-optics/connector-insertion-loss", { ...joint, lateralOffset: offset, angularMisalign: tilt });
    near(10 ** (-(loss.lateralLoss + loss.angularLoss) / 10), transmission, 0.013, `${offset} µm, ${tilt}°`);
  }
});

test("beam wander over 1 km: Andrews & Phillips 2005, 2nd ed., ch. 6 example 4 (p. 216), 1.81 cm", () => {
  // https://doi.org/10.1117/3.626196. 1.55 µm, 10 cm beam diameter, Cn² = 5e-14.
  near(run("/free-space-comms/beam-wander", { wavelength: 1550, beamRadius: 5, pathLength: 1, cn2: 5e-14 }).rmsWander, 1.81, 0.01, "cm");
});

test("diffraction in beam wander: Churnside & Lataitis 1990, Appl. Opt. 29, 926, Fig. 3, collimated beam", () => {
  // https://doi.org/10.1364/AO.29.000926. Variance over its value without diffraction, read from the curve at √(λL)/D = 10, D the 1/e
  // diameter. They follow the centre of gravity: 1.52 in place of the 2.42 of Andrews & Phillips, an rms of 0.79 times the page's.
  const W0 = 0.01, wavelength = 1e-6, L = (10 * Math.SQRT2 * W0) ** 2 / wavelength;
  near(beamWanderVarianceDiffracting(1e-15, L, W0, wavelength) / beamWanderVariance(1e-15, L, W0), 0.48, 0.01, "ratio");
});

test("loss at 1550 nm in fog, haze and clear air: Kim et al. 2001, Proc. SPIE 4214, 26, Table 4 (p. 36)", () => {
  // https://doi.org/10.1117/12.417512. Printed to one or two figures; only the losses are compared, not the page's ranking.
  for (const [visibility, loss, tol] of [[0.05, 340, 0.5], [0.2, 85, 0.5], [0.5, 34, 0.5], [1, 10, 0.5], [2, 4, 0.5], [4, 2, 0.5], [10, 0.4, 0.05], [23, 0.2, 0.05]])
    near(run("/free-space-comms/wavelength-selection", { range: 1, visibility }).loss1550, loss, tol, `dB/km at ${visibility} km`);
});

test("silicon array lit from the front: Seib 1974, IEEE Trans. Electron Devices 21, 210, Table I (p. 212)", () => {
  // https://doi.org/10.1109/T-ED.1974.17898. Collected share for 40, 1000 and 5000 cm⁻¹ (1.06, 0.8 and 0.6 µm), depletion depth and
  // diffusion length in µm. His 40 cm⁻¹ gives 12 % at 1.06 µm; the page's newer absorption data (about 11 cm⁻¹) gives 4 %.
  for (const [depletion, diffusion, ...shares] of [[4.5, 30, 0.12, 0.84, 0.99], [4.5, 100, 0.3, 0.94, 1], [9, 30, 0.14, 0.9, 1]])
    [4e3, 1e5, 5e5].forEach((alpha, i) =>
      near(seibCollection(0, alpha, depletion * 1e-6, diffusion * 1e-6), shares[i], 0.006, `${alpha / 100} cm⁻¹, ${depletion} and ${diffusion} µm`));
  near(seibDiffusionMtf(5e4, 4e3, 4.5e-6, 30e-6), 0.25, 0.01, "Fig. 2, 1.06 µm at 50 cycles/mm");
  const page = run("/detectors/pixel-crosstalk", { wavelength: 800, depletionDepth: 4.5, diffusionLength: 30 });
  near(page.collected, 84, 3.5, "% at 800 nm with the page's own absorption");
});

test("Gires–Tournois mirrors in a dye laser: Kuhl & Heppner 1986, IEEE J. Quantum Electron. 22, 182, p. 183", () => {
  // https://doi.org/10.1109/JQE.1986.1072855. Reflectance 32 %, silica spacer (n = 1.45) of 5 and 10 half-waves at 635 nm. Printed: delay
  // 3 to 36 fs and 6 to 72 fs. The model gives 38 and 76 fs at the top, 6 % more: r = √0.32 without the dispersion of the layers.
  for (const [halfWaves, low, high] of [[5, 3, 36], [10, 6, 72]]) {
    const thickness = (halfWaves * 635) / 2 / 1.45, page = { reflectivity: 0.32, n: 1.45, thickness };
    near(run("/wave-optics/gires-tournois", { ...page, wavelength: 635 }).groupDelay, low, 0.15, "fs, lowest");
    const top = run("/wave-optics/gires-tournois", { ...page, wavelength: (635 * halfWaves) / (halfWaves + 0.5) });
    near(top.groupDelay, high, 0.065 * high, "fs, highest");
  }
});

test("variance of the median of 3, 5 and 9 normal values: Teichroew 1956, Ann. Math. Stat. 27, 410, Table II (p. 417)", () => {
  // https://doi.org/10.1214/aoms/1177728266. A correction to the paper (doi:10.1214/aoms/1177704880) was not read.
  for (const [n, variance] of [[3, 0.4486711046], [5, 0.2868336616], [9, 0.1661012814]]) near(medianVarianceFactor(n), variance, 1e-6, `n = ${n}`);
  near(run("/imaging/denoising-algorithms", { filter: "median", filterSize: 3 }).noiseRatio, Math.sqrt(0.1661012814), 1e-5, "3 × 3 median");
});

test("scratch test of aluminium on glass: Benjamin & Weaver 1960, Proc. R. Soc. Lond. A 254, 163, Table 5 (p. 174)", () => {
  // https://doi.org/10.1098/rspa.1960.0012. Tip radius in cm and critical load in g; the shear stress at stripping in 1e8 dyn/cm² should
  // not depend on the tip. Glass of 400 kg/mm². The printed equation divides by √(r² − a²), as here; Tables 4 and 6 follow a/r.
  for (const [r, grams, contact, shear] of [[0.003, 3, 0.00015, 20], [0.04, 300, 0.0015, 15], [0.08, 1000, 0.0028, 14]]) {
    const page = run("/thin-film/adhesion-testing", { tipRadius: r * 1e4, criticalLoad: grams * 9.80665e-3, hardness: 400 * 9.80665e-3 });
    near(page.contactRadius / 1e4, contact, 0.00006, "cm");
    near(page.shearStress / 10, shear, 0.5, "1e8 dyn/cm²");
  }
  // Fig. 2: the track of the same tip at 500 g measured about 22 µm in radius; the full-plastic contact radius is 20 µm.
  near(run("/thin-film/adhesion-testing", { tipRadius: 300, criticalLoad: 0.5 * 9.80665, hardness: 400 * 9.80665e-3 }).contactRadius, 20, 2.5, "µm");
});

test("bent silica strip: Ennos 1966, Appl. Opt. 5, 51, pp. 52–53, one fringe is 570 dyn/cm", () => {
  // https://doi.org/10.1364/AO.5.000051. Strip 4.45 cm long, about 0.18 mm thick, calibrated with weights to 1 %: one fringe (316 nm) at
  // its centre is 0.57 N/m, or 57 kg/cm² in 100 nm. The silica is taken as 70 GPa and 0.17; the paper does not print them.
  const strip = { radius: 22.25, substrateThickness: 0.18, youngsModulus: 70, poissonRatio: 0.17, thickness: 100, deflectionUm: 0.3164 };
  const read = run("/thin-film/stress-measurement", strip);
  near(Math.abs(read.forcePerWidth), 0.57, 0.02, "N/m");
  near(Math.abs(read.stress), 57 * 0.0980665, 0.3, "MPa");
  // The same calibration from the other side: the bow that 57 kg/cm² gives.
  const bow = run("/thin-film/coating-stress", { sigmaFilm: 57 * 0.0980665, dFilm: 100, eSub: 70, nuSub: 0.17, tSub: 0.18 });
  near((Math.abs(bow.curvature1) * 0.02225 ** 2) / 2 * 1e9, 316.4, 14, "nm");
});

test("bare silver, 100 nm: Song et al. 1985, Appl. Opt. 24, 1164, Fig. 8 (p. 1167)", () => {
  // https://doi.org/10.1364/AO.24.001164. Measured with a spectrophotometer, copper beneath: about 5 % at 318 nm and 96 to 98 % from
  // 450 to 650 nm, read from the curve.
  const silver = run("/thin-film/protected-silver", { agThickness: 100, protectThick: 0, adhesionThick: 0 });
  near(silver.minWavelength, 318, 5, "nm");
  near(100 * silver.minR, 5, 2, "%");
  near(100 * silver.visMean, 97, 1.5, "%");
});

test("fibre loss growing with dose: Griscom et al. 1994, IEEE Trans. Nucl. Sci. 41, 523, Fig. 3a (p. 525), exponent 0.64", () => {
  // https://doi.org/10.1109/23.299793. Germanium-doped fibre at 1.3 µm, −55 °C, 28 rad/s. Points read from the plot: 4.2 dB/km at 100 rad
  // (1 Gy) sets A₁; 18.5, 83 and 356 dB/km at 10, 100 and 1000 Gy are compared.
  for (const [dose, loss] of [[10, 18.5], [100, 83], [1000, 356]])
    near(1000 * run("/materials/radiation-damage", { a1: 0.0042, exponent: 0.64, dose }).attenuation, loss, 0.05 * loss, `dB/km at ${dose} Gy`);
});

test("stress-optic constant of vitreous silica: Primak & Post 1959, J. Appl. Phys. 30, 779, Table III (p. 781)", () => {
  // https://doi.org/10.1063/1.1735231. Averages in 1e-12 per Pa. The page keeps 3.55 at every wavelength, 3 % low at 436 nm.
  for (const [wavelength, constant, tol] of [[643.8, 3.51, 0.05], [589.2, 3.54, 0.02], [546.1, 3.56, 0.02], [435.8, 3.66, 0.12]])
    near(run("/materials/photoelastic", { material: "silica", wavelength }).coefficient, constant, tol, `${wavelength} nm`);
});

test("beam coupling in barium titanate: Klein & Valley 1985, J. Appl. Phys. 57, 4901, Table I and Fig. 3 (p. 4903)", () => {
  // https://doi.org/10.1063/1.335313, axis label as corrected in doi:10.1063/1.335877. 442 nm, ε = 168, n = 2.4. Trap density (1e16 cm⁻³)
  // and coefficient (pm/V) are the printed fits; 1/(ΓΛ) in µm/cm is read from the plot at 1/Λ² in µm⁻². The four points of K2 are data.
  const coupling = (traps: number, r: number, x: number) => {
    const angle = (2 * Math.asin((0.442 * Math.sqrt(x)) / 2) * 180) / Math.PI;
    const page = run("/materials/photorefractive", { material: "custom", wavelength: 442, angle, n: 2.4, epsilon: 168, r, traps });
    return 1 / (page.gamma * page.period);
  };
  for (const [x, value] of [[2.2, 0.34], [3.65, 0.37], [5.65, 0.42], [9.75, 0.55]]) near(coupling(8.7, 12, x), value, 0.06 * value, `K2 at ${x}`);
  for (const [name, traps, r, value] of [["G/L", 4.4, 7.3, 1.32], ["R1", 8.1, 9.5, 0.725], ["R2", 2.8, 7.9, 1.555], ["GB3", 6.1, 9.7, 0.805], ["SC", 4.2, 8.3, 1.225]] as const)
    near(coupling(traps, r, 10), value, 0.08 * value, `line of ${name}`);
});

test("one-stage scrambler with a sine drive: Heismann 1996, J. Lightwave Technol. 14, 1801, Fig. 6a (p. 1806)", () => {
  // https://doi.org/10.1109/50.532017. Measured degree of polarization: 0.03 at the first minimum, then maxima read as 0.40, 0.30 and 0.25.
  // The page gives 0 at the minimum, where the drive is 2.405 rad, and the maxima of |J₀| at 3.832, 7.016 and 10.173 rad.
  for (const [amplitude1, dop, tol] of [[2.4048, 0.03, 0.031], [3.8317, 0.4, 0.01], [7.0156, 0.3, 0.01], [10.1735, 0.25, 0.01]])
    near(run("/polarization/polarization-scrambling", { stages: 1, axis1: 0, azimuth: 45, amplitude1 }).residualDop, dop, tol, `${amplitude1} rad`);
});

test("most hazardous viewing position: Schulmeister 2005, Proc. SPIE 5688, 401, pp. 405 to 408", () => {
  // https://doi.org/10.1117/12.608423. Gaussian beam, eye accommodating from 10 cm, α is the 63 % diameter of the image.
  // Middle region: the ratio of the power through 7 mm to α peaks where the beam at the eye is 8.8 mm wide, with 72 % through 7 mm.
  const view = (beamDiam: number, viewingDistance: number) => run("/laser-safety/retinal-image-size", { wavelength: 1064, beamDiam, beamDivergence: 30, viewingDistance });
  const through = (beam: number) => 1 - Math.exp(-2 * (7 / beam) ** 2);
  let worst = view(1, 10);
  for (let z = 10; z <= 60; z += 0.25) {
    const page = view(1, z);
    if (through(page.beamAtEye) / page.alpha > through(worst.beamAtEye) / worst.alpha) worst = page;
  }
  near(worst.beamAtEye, 8.8, 0.1, "mm at the eye");
  near(100 * through(worst.beamAtEye), 72, 1, "% through 7 mm");
  // The formulas are simpler and place it at 9.2 mm/θ, with α = d₀θ/(√2 · 9.2 mm).
  for (const d0 of [0.5, 0.7, 1]) near(view(d0, 920 / 30).alpha, (d0 * 30) / (Math.SQRT2 * 9.2), 0.02, `mrad, ${d0} mm waist`);
  // Divergence above 92 mrad: worst at 10 cm, α = d₀/(√2 · 10 cm). Waist above 9 mm: worst at the waist, α = θ/√2.
  near(run("/laser-safety/retinal-image-size", { wavelength: 1064, beamDiam: 0.5, beamDivergence: 150, viewingDistance: 10 }).alpha, 3.536, 0.01, "mrad, wide");
  near(run("/laser-safety/retinal-image-size", { wavelength: 1064, beamDiam: 10, beamDivergence: 5, viewingDistance: 1 }).alpha, 3.536, 0.01, "mrad, large");
  // An image above 1.5 mrad needs a beam parameter product of 19.5 mm·mrad: M² of 29 at 532 nm and 14.4 at 1064 nm.
  for (const [wavelength, m2, tol] of [[532, 29, 0.5], [1064, 14.4, 0.05]]) {
    const limit = run("/laser-safety/retinal-image-size", { wavelength, beamDiam: 19.5 / 92, beamDivergence: 92, viewingDistance: 10 });
    near(limit.beamQualityM2, m2, tol, `M² at ${wavelength} nm`);
    near(limit.alpha, 1.5, 0.02, "mrad");
  }
});

test("geometric loss of a 271 m link: Report ITU-R F.2106-1 (2010), §5.1.2 (pp. 22 to 23)", () => {
  // Printed: 4 mrad, receiver of 0.00785 m² (10 cm across), beam 1.084 m wide, 20.70 dB. The report starts the beam from a point.
  const link = run("/free-space-comms/geometric-loss", { txBeamDivergence: 4, range: 0.271, txAperture: 0.1, rxAperture: 10 });
  near(link.beamDiameter, 1.084, 0.0005, "m");
  near(link.topHatLoss, 20.7, 0.005, "dB");
});

test("plenoptic camera: Ng et al. 2005, Stanford CTSR 2005-02, §3.1 and §5.1", () => {
  // Camera of 4000 × 4000 pixels of about 9 µm behind 125 µm lenslets of 500 µm focal length. Printed: lenslets of f/4, spacing to be held
  // to about 36 µm, just under 14 pixels across a lenslet, 292 × 292 lenslets used. The page counts whole pixels (13) and so 288 lenslets
  // on the nominal sensor. Theory in the report extends the depth of field 12 times; the prototype reached about half of that, the page 13.
  const camera = run("/imaging/plenoptic-camera", { mainLensFocalMm: 140, mainFNumber: 4, microLensFocalMm: 0.5, microLensPitchUm: 125, pixelPitchUm: 9, sensorWidthPx: 4000, sensorHeightPx: 4000 });
  near(camera.lensletFNumber, 4, 1e-9, "f-number");
  near(camera.spacingTolerance, 36, 0.5, "µm");
  near(camera.pixelsAcross, 13.9, 1, "pixels across");
  near(camera.lensletsX, 292, 5, "lenslets");
  near(camera.imageRefocusRange / camera.imageDofConventional, 12, 1, "times the depth of field");
});

test("wavelength calibration residuals: Liu & Hennelly 2022, Appl. Spectrosc. 76, 1283, transmission spectrometer, krypton lines", () => {
  // https://doi.org/10.1177/00037028221111796. Focal length 85 mm, 1024 pixels of 26 µm, first order, light in and out at 45°, twelve lines.
  // Measured rms residual of a fit of degree 1 and 2: 0.571 and 0.0197 nm. The paper prints both 2455 and 2615.8 lines/mm for the grating;
  // the page gives 0.42 and 0.017 nm for the first (at 45°) and 0.61 and 0.021 nm for the second (centred on the printed 530 to 610 nm).
  // At degree 3 the page has 0.001 nm left; the measured 0.004 nm includes the error of finding the peaks, which the page leaves out.
  const lines = [556.2225, 557.0289, 558.0387, 564.9562, 567.2451, 570.7513, 583.2857, 587.0916, 587.99, 599.385, 601.2156, 605.6126].map((nm) => nm * 1e-9);
  const residuals = (centre: number, grooves: number) => {
    const setup = czernyTurner(centre, 1e-3 / grooves, 1, 0, 0.085, 26e-6, 1024);
    const pixels = lines.map((l) => wavelengthToPixel(l, setup));
    return [1, 2, 3].map((degree) => {
      const fit = fitPolynomial(pixels, lines, degree, 511.5, 511.5);
      assert.ok(fit, `degree ${degree}`);
      return fit.rms * 1e9;
    });
  };
  const low = residuals((2e-3 / 2455) * Math.SQRT1_2, 2455);
  const high = residuals(570e-9, 2615.8);
  near(low[0], 0.423, 0.001, "nm, degree 1, 2455 lines/mm");
  near(high[0], 0.614, 0.001, "nm, degree 1, 2615.8 lines/mm");
  assert.ok(low[0] < 0.57125 && 0.57125 < high[0], "degree 1: the measured value lies between the two");
  assert.ok(low[1] < 0.01965 && 0.01965 < high[1], "degree 2: the measured value lies between the two");
  assert.ok(low[2] < 0.0043 && high[2] < 0.0043, "degree 3: below the measured value");
});

test("emittance of 24 nm of silver: Coatings 13, 1556 (2023), Table 2 (p. 8)", () => {
  // https://doi.org/10.3390/coatings13091556. Sputtered silver between 47 nm layers of aluminium-doped zinc oxide, four deposition powers.
  // From the infrared reflectance 0.025 to 0.031, from the sheet resistance 0.015 to 0.016; the authors trust the second more.
  // The page gives 0.016 and says that real films emit more. The oxide is taken as n = 2; 1.6 changes nothing at this precision.
  const { eps } = run("/thin-film/emissivity-control", { film: "Ag", filmThick: 24, nCoat: 2, coatThick: 47, temp: 283 });
  near(eps, 0.0155, 0.001, "from the sheet resistance");
  assert.ok(eps < 0.025, "below the values from the infrared reflectance");
  near(eps, 0.0162, 0.0001, "page");
});

test("satellite downlink: Giggenbach et al. 2023, Int. J. Satell. Commun. Netw. 41, 460, Table V", () => {
  // https://doi.org/10.1002/sat.1478. 1 W at 1550 nm, 1.0 mrad FWHM (1/e² is √(2/ln 2) wider), 30 cm telescope. Losses at 595 and 1065 km:
  // transmitter 1 dB, pointing 3 dB, atmosphere 0.5 and 1 dB, receiver 4.1 dB. The printed receiver gain, 114.2 dB, leaves out the shadow of the secondary
  // mirror; the page has an open aperture, 115.7 dB, and so −46.1 and −51.7 dBm at the detector where −47.6 and −53.2 dBm are printed.
  for (const [range, misc, pathLoss, power, margin] of [[595, 8.6, 253.7, -47.6, 11.4], [1065, 9.1, 258.7, -53.2, 5.9]]) {
    const link = run("/free-space-comms/link-budget", { txPower: 30, divergence: Math.sqrt(2 / Math.LN2), rxAperture: 30, range, wavelength: 1550, atmosphere: 0, misc, sensitivity: -59 });
    near(link.txGain, 70.4, 0.05, "dB, transmitter gain");
    near(link.fspl, pathLoss, 0.05, "dB, path loss");
    near(link.rxGain - 114.2, 1.5, 0.05, "dB, shadow of the mirror");
    near(link.receivedPower - (link.rxGain - 114.2), power, 0.1, "dBm");
    near(link.margin - (link.rxGain - 114.2), margin, 0.1, "dB, margin");
  }
});

test("link budget: the loss per km is questioned over a satellite distance only", () => {
  const schema = findSchema("/free-space-comms/link-budget")!;
  const warned = (inputs: Record<string, string>) => {
    const parsed = parseInputs(schema, new URLSearchParams(inputs));
    if (!parsed.ok) throw new Error(parsed.error);
    return runSchema(schema, parsed.values).warnings.some((w) => w.includes("whole range"));
  };
  assert.deepEqual([warned({ range: "10" }), warned({ range: "595" }), warned({ range: "595", atmosphere: "0" })], [false, true, false]);
});

test("specialty fibres: cut-off and mode-field diameter of the manufacturers' data sheets", () => {
  // Sheets read 2026-12-29: Thorlabs TTN019885-S01 Rev D and TTN028984-S01 Rev B, nLIGHT Er16-8/125 and Yb1200-4/125, Nufern SM-TSF-9/125 (NU0127).
  // Printed cut-off (nm) and mode-field diameter (µm), each with its tolerance; the thulium sheet gives no tolerance for the mode field (5 % taken).
  for (const [fiber, cutoff, dCutoff, mfd, dMfd] of [["pm", 1380, 60, 10.1, 0.4], ["edf", 1250, 150, 9.5, 0.8], ["ydf", 1010, 70, 4.4, 0.8], ["tdf", 1750, 100, 10.5, 0.53]] as const) {
    const f = run("/fiber-optics/specialty-fiber", { fiber });
    near(f.cutoffModel, cutoff, dCutoff, `nm, cut-off of ${fiber}`);
    near(f.mfdAtSheetLambda, mfd, dMfd, `µm, mode field of ${fiber}`);
  }
  // ZBLAN: the sheet gives an upper limit for the cut-off, 2.3 µm.
  const zblan = run("/fiber-optics/specialty-fiber", { fiber: "zblan" });
  assert.ok(zblan.cutoffModel < 2300, "below the limit");
  near(zblan.mfdAtSheetLambda, 10.5, 0.5, "µm");
  // As₂S₃: Laser Focus World 49 (12), 2013: 9 µm core, aperture 0.3, cut-off 3.5 µm. The page has the later sheet, aperture 0.225.
  near(specialtyCutoff({ ...SPECIALTY_FIBERS.chalcogenide, NA: 0.3 }) * 1e6, 3.5, 0.05, "µm");
});

test("polarizer types: the vendor's specification tables, and the efficiency printed for the film", () => {
  // Thorlabs product-family pages, Specs and Damage Thresholds tabs, read again 2026-12-29:
  // range (nm), extinction ratio, aperture (mm), pulsed (J/cm²) and CW (W/cm) damage thresholds.
  const printed = {
    "glan-taylor": [350, 2300, 100_000, 10, 20, undefined],
    "glan-thompson": [350, 2300, 100_000, 10, 2, 2000],
    wollaston: [350, 2300, 100_000, 10, 5, 100],
    rochon: [200, 6000, 10_000, 10, undefined, undefined],
    "wire-grid": [2500, 30_000, 150, 18, undefined, undefined],
    film: [400, 700, 1000, 50.8, undefined, undefined],
    plate: [1064, 1064, 10_000, 21.6, 2, 1000],
    "pbs-cube": [900, 1300, 1000, 20.32, 2, 1000],
  };
  for (const id of POLARIZER_IDS) {
    const p = POLARIZERS[id];
    assert.deepEqual([p.lambdaMin_nm, p.lambdaMax_nm, p.er, p.aperture_mm, p.pulsed?.fluence_J_cm2, p.cw?.linear_W_cm], printed[id], id);
  }
  // Film: 1000:1 and 38 % for unpolarized light are inputs; the printed polarization efficiency, above 99 %, is not.
  assert.ok(run("/polarization/polarizer-types", {})["film:dop"] > 0.99, "efficiency of the film");
});

test("size of a hyperspectral cube: Cubert catalogue 2024, technical specifications", () => {
  // Bands, pixels and file size of three cameras: 164 × 410 × 410, below 55 MB; 38 × 200 × 200, 3 MB; 51 × 290 × 275 (282 per side), below 8 MB.
  // The sensors have 12 bits; only 16-bit words give the 3 MB (12 bits packed: 2.2).
  const cube = (spectralBands: number, spatialPixels: number, bitDepth = 16) => run("/imaging/hyperspectral-microscopy", { spectralBands, spatialPixels, bitDepth }).cubeSize;
  near(cube(164, 410), 52.6, 0.05, "MiB");
  near(cube(38, 200), 2.9, 0.05, "MiB, printed as 3 MB");
  near(cube(51, 282), 7.7, 0.05, "MiB");
  near(cube(38, 200, 12), 2.2, 0.05, "MiB, packed");
  // Spectral sampling printed: 4 nm for 350 to 1000 nm in 164 bands, 8 nm for 450 to 850 nm in 51 bands.
  near(run("/imaging/hyperspectral-microscopy", { startNm: 350, endNm: 1000, spectralBands: 164 }).bandwidth, 4, 0.05, "nm");
  near(run("/imaging/hyperspectral-microscopy", { startNm: 450, endNm: 850, spectralBands: 51 }).bandwidth, 8, 0.2, "nm");
});

test("back-illuminated sensor with twice the sensitivity: Sony press release of 11 June 2008", () => {
  // Same 1.75 µm pixel from the front and from the back: sensitivity +6 dB ("nearly twofold"), noise −2 dB, signal-to-noise ratio +8 dB.
  // The page keeps the noise floor the same for both, so it gives the 6 dB and not the 2 dB of lower noise.
  const r = run("/detectors/back-illumination", { fiQE: 0.4, biQE: 0.8, cfaTransmission: 1, microlensGain: 1, regime: "read" });
  near(r.snrGainDb, 6, 0.05, "dB");
});

test("dispersion of two grating spectrometers: HORIBA iHR320 and iHR550", () => {
  // Product page, 1200 lines/mm at 500 nm: 2.31 nm/mm with f = 320 mm and 1.34 nm/mm with f = 550 mm, magnification 1.1.
  // The page has the grating in Littrow, 17.46°, and gives 2.48 and 1.45 nm/mm: 8 % more.
  const littrow = (Math.asin(0.5 * 0.6) * 180) / Math.PI;
  const pitch = 1e6 / 1200;
  for (const [f, printed] of [[320, 2.31], [550, 1.34]]) {
    const page = run("/spectroscopy/conc-mirror", { radius: 2 * f, slitWidth: 1000, littrowAngle: littrow });
    near(page.focalLength, f, 1e-9, "mm");
    const dispersion = 500 / page.resolvingPower;
    near(dispersion / printed, 1.077, 0.003, "nm/mm over the printed value");
    // The printed dispersion fixes the angle of the diffracted beam, the grating equation the other one; their cosines give the printed magnification.
    const beta = Math.acos((printed * f) / pitch);
    const alpha = Math.asin(0.6 - Math.sin(beta));
    near(Math.cos(alpha) / Math.cos(beta), 1.1, 0.05, "magnification");
  }
});

test("electron-multiplying gain: Robbins & Hadwen 2003, IEEE Trans. Electron Devices 50, 1227, Fig. 7", () => {
  // Measured on a register of 536 elements: F² of about 2.0 for gains of 10 and more (points from 1.85 to 2.07), 1 at unity gain,
  // so the noise factor F levels off at about 1.4. The page prints the signal-to-noise ratio; S²/SNR² = F²S + (89 e⁻/G)².
  const signal = 950; // 1000 photons at the quantum efficiency of 95 %
  const squared = (emGain: number) => {
    const r = run("/detectors/ccd-vs-cmos", { photons: 1000, exposureTime: 1e-3, emGain });
    return ((signal / r.snrEmccd) ** 2 - r.emccdFloor ** 2) / signal;
  };
  near(squared(1), 1, 1e-3, "F² at unity gain");
  for (const gain of [30, 100, 600]) {
    near(squared(gain), 2, 0.1, `F² at a gain of ${gain}`);
    near(Math.sqrt(squared(gain)), 1.4, 0.05, `F at a gain of ${gain}`);
  }
});

test("doubling in periodically poled lithium niobate: Miller et al. 1997, Opt. Lett. 22, 1834, p. 1835", () => {
  // 53 mm crystal, 1064 nm. Loose focus gave 14 pm/V; with that value 8.5 %/W was predicted and measured for confocal focusing (ξ = 1).
  // Perfect first-order poling, 14/0.78 = 18 pm/V, was predicted to give 14 %/W. The index is not printed; it is that of the site's LiNbO₃ fit.
  const n = Math.sqrt(crystalIndices("linbo3", 1.064e-6).ne * crystalIndices("linbo3", 0.532e-6).ne);
  const page = (deff: number) => run("/materials/nonlinear-crystals", {
    material: "custom", length: 53, pumpPower: 1, pumpWavelength: 1064, deff, n, walkoff: 0,
    waist: Math.sqrt((53e-3 * 1.064e-6) / (2 * Math.PI * n)) * 1e6,
  });
  const r = page(14);
  near(r.xi, 1, 1e-6, "confocal focusing");
  // At Δk = 0 the page gives 6.6 %/W. The experiment sets the temperature for the most green light, which is the tuned value.
  near(r.K, 6.57, 0.02, "%/W at Δk = 0");
  near(r.kTuned, 8.5, 0.25, "%/W measured");
  near(page(14 / 0.78).kTuned, 14, 0.5, "%/W for perfect poling");
});

test("focal shift in water: Hell et al. 1993, J. Microsc. 169, 391, p. 401", () => {
  // Measured with an oil objective of NA 1.3 on layers of 138 and 60 µm: they appear at 166 and 72 µm in water, 1.203 and 1.2 times as thick.
  // The page prints the two limits of the ray model, real over nominal depth; the paper prints them as 1.14 (paraxial) and 2.8 (marginal).
  const r = run("/imaging/cleared-tissue", { na: 1.3, nMedium: 1.33, nImm: 1.518 });
  near(1 / r.paraxialShift, 1.14, 0.005, "paraxial");
  near(1 / r.marginalShift, 2.8, 0.05, "marginal");
  for (const [real, nominal] of [[138, 166], [60, 72]]) {
    const measured = real / nominal;
    assert.ok(measured < r.paraxialShift && measured > r.marginalShift, "between the two limits");
    near(r.paraxialShift / measured, 1.05, 0.01, "paraxial value over the measured one");
  }
});

test("ion momentum: Targove & Macleod 1988, Appl. Opt. 27, 3779, Table I, 500 eV ions during LaF₃ deposition", () => {
  // p = J√(2mγE) in units of 10⁴ (µA/cm²)(u·eV)^½, γ the largest share of energy a hit passes on.
  // The paper gives no number of ions per molecule, so only the momentum is compared; it does not depend on the film.
  const E_CHARGE = 1.602176634e-19;
  const table: [string, number, number, [number, number][]][] = [
    ["neon", 20.18, 0.86, [[39, 0.51], [57, 0.74], [100, 1.32]]],
    ["argon", 39.95, 0.829, [[40, 0.72], [60, 1.09]]],
    ["krypton", 83.8, 0.687, [[20, 0.48], [36, 0.86], [62, 1.48]]],
  ];
  for (const [gas, ionMass, gamma, rows] of table) {
    for (const [ionCurrentDensity, printed] of rows) {
      const r = run("/thin-film/ion-assisted-deposition", { ionEnergy: 500, ionCurrentDensity, depositionRate: 0.6, ionMass });
      const perArea = r.momentumPerMolecule * r.moleculeFlux * E_CHARGE * 100; // A/m² = 100 µA/cm²
      near((perArea * Math.sqrt(gamma)) / 1e4, printed, 0.015, `${gas}, ${ionCurrentDensity} µA/cm²`);
    }
  }
});

test("microscope resolution at 488 nm: Cole et al. 2011, Nat. Protoc. 6, 1929, Table 1 and Fig. 8", () => {
  // Table 1: calculated widths, lateral and axial, nm.
  for (const [na, refractiveIndex, lateral, axial] of [[0.6, 1, 415, 2147], [1, 1.33, 249, 948], [1.2, 1.33, 207, 568], [1.4, 1.51, 178, 455]]) {
    const r = run("/imaging/3d-reconstruction", { method: "widefield", na, refractiveIndex, wavelengthNm: 488 });
    near(r.lateral / lateral, 1, 0.012, `lateral, NA ${na}`);
    near(r.axial / axial, 1, 0.012, `axial, NA ${na}`);
  }
  // Fig. 8b, measured: a 100 nm bead with an oil objective of NA 1.4 and a pinhole of 1 Airy unit, 247 and 668 nm.
  // The page gives the ideal lens, 175 and 366 nm, so the real one is 1.4 and 1.8 times wider.
  const ideal = run("/imaging/3d-reconstruction", { method: "confocal", na: 1.4, refractiveIndex: 1.51, wavelengthNm: 488, pinholeAU: 1 });
  near(247 / ideal.lateral, 1.41, 0.02, "measured over ideal, lateral");
  near(668 / ideal.axial, 1.83, 0.02, "measured over ideal, axial");
});

test("chance of finding the other terminal: Li et al. 2011, Opt. Express 19, 2381, Eq. 3", () => {
  // About 98.9 % when the half width of the searched field is three standard deviations. The page takes the uncertainty as 3σ and the full field.
  near(run("/free-space-comms/acquisition-tracking", { fov: 6, uncertainty: 3 }).stareProbability, 98.9, 0.05, "%");
});

test("contiguous reflecting stacks: Turner & Baumeister 1966, Appl. Opt. 5, 69, p. 71", () => {
  // Indices 2.3 and 1.38 on glass of 1.52. Two stacks touch when their thicknesses are in the ratio 0.72.
  const indices = { nH: 2.3, nL: 1.38, nSub: 1.52, nInc: 1 };
  near(1 / run("/thin-film/wavelength-separation", { ...indices, numPairs: 6 }).minRatio, 0.72, 0.005, "thickness ratio of two stacks");
  // Fig. 6: three touching stacks of [H/2 L H/2]⁵ have thicknesses 1 : 1.38 : 1.9, the thinnest next to the glass.
  const zone = (1 + stopBandHalfWidth(2.3, 1.38)) / (1 - stopBandHalfWidth(2.3, 1.38));
  const band = (width: number) => ({ ...indices, blockFrom: 400, blockTo: 400 * width, passFrom: 1200, passTo: 2000, pairs: 5 });
  assert.equal(run("/thin-film/uv-blocking", band(zone ** 3 * 0.999)).stackCount, 3);
  assert.equal(run("/thin-film/uv-blocking", band(zone ** 3 * 1.001)).stackCount, 4);
  const [thick, middle, thin] = staggeredDesignWavelengths("long-pass", 400e-9, 400e-9 * zone ** 3 * 0.999999, 2.3, 1.38);
  near(middle / thin, 1.38, 0.005, "second stack");
  near(thick / thin, 1.9, 0.02, "third stack, listed first, on the air side");
});

test("étalon against grating: Jacquinot 1954, J. Opt. Soc. Am. 44, 761, p. 764", () => {
  // Gain of 3.4/β for a grating blazed at 30°, β the angular height of its slit; the page compares ideal instruments.
  // Printed corrections of the étalon: resolving power 0.7 of the theoretical one, mean transmission of a ring π/4.
  // The paper takes equal areas of plate and grating, the page equal beams: the factor cos 30°.
  for (const beta of [1 / 10, 1 / 100]) {
    const r = run("/spectroscopy/jacquinot", { gratingFocal: 1000, slitHeight: 1000 * beta, littrowAngle: 30 });
    const gain = (r.jacquinotAdvantage * 0.7 * (Math.PI / 4)) / Math.cos(Math.PI / 6);
    near((gain * beta) / 3.4, 1, 0.02, "gain times slit height");
  }
});

test("heating of laser eyewear: HEW Publication (FDA) 79-8086 (1979), pp. 15-16 and Appendix G-2, measured (not counted as a comparison)", () => {
  // First visible damage after 1 s at 514.5 nm, beam 1.8 mm at 1/e²: six plastic samples at 6 to 18 W/cm², six glass ones at 122 to 287 W/cm².
  // The plastics are not named and the thickness is not given, so only the range is checked, for 2 and 3 mm.
  const atTransition = (material: string, deposition: string, thickness: number) => {
    const r = run("/laser-safety/thermal-lens-hazard", { material, deposition, thickness, power: 1000, absorption: 1, beamDiameter: 1.8, exposureTime: 1 });
    return r.meanIrradiance * r.maxAbsorbedPower; // W/cm² per watt of power, times the power that reaches the glass transition
  };
  for (const [materials, low, high] of [[["polycarbonate", "pmma"], 6, 18], [["glass"], 122, 287]] as const) {
    for (const material of materials) {
      for (const thickness of [2, 3]) {
        assert.ok(atTransition(material, "surface", thickness) < low, `${material}, ${thickness} mm, absorbed at the face`);
        assert.ok(atTransition(material, "volume", thickness) > high, `${material}, ${thickness} mm, absorbed evenly`);
      }
    }
  }
  near(atTransition("polycarbonate", "surface", 3), 3.9, 0.05, "polycarbonate, face");
  near(atTransition("pmma", "volume", 2), 20.1, 0.05, "PMMA, evenly");
});

test("rotating compensator: Montarou & Gaylord 2004, Appl. Opt. 43, 6580, Fig. 3 and p. 6584", () => {
  // Crossed polarizers, sample at 45°, compensator of λ/10.
  const wavelength = 546;
  const light = (sample: number, compAxis: number) =>
    run("/polarization/birefringence-imaging", {
      light: "mono", compensator: "custom", polarizer: 0, analyzer: 90, axis: 45, wavelength, retardance: wavelength * sample, compRetardance: wavelength / 10, compAxis,
    }).transmission;
  // Sample of λ/18: printed minima at 107.03° and 162.97°, a maximum at 135° between them.
  for (const angle of [107.03, 162.97]) {
    assert.ok(light(1 / 18, angle) < light(1 / 18, angle - 0.02), `${angle}°, below`);
    assert.ok(light(1 / 18, angle) < light(1 / 18, angle + 0.02), `${angle}°, above`);
  }
  // Largest sample that still gives the two minima: 0.91715 times the compensator. Beyond it 135° is itself the minimum.
  assert.ok(light(0.09171, 134.9) < light(0.09171, 135), "0.9171: still a maximum at 135°");
  assert.ok(light(0.09172, 134.9) > light(0.09172, 135), "0.9172: a minimum at 135°");
});

test("limit of a hard-decision code of rate 239/255: Smith et al. 2012, J. Lightwave Technol. 30, 110, p. 111 and section VI", () => {
  const page = (berLimit: number) => run("/free-space-comms/channel-capacity", { modulation: "BPSK", berLimit });
  // Input error rate at which the overhead of the code is the smallest possible one.
  let low = 1e-4;
  let high = 0.05;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (page(middle).minimumOverhead > (100 * 16) / 239) high = middle;
    else low = middle;
  }
  const limit = page(1e-15).requiredSnr - page(low).requiredSnr + 10 * Math.log10(239 / 255);
  near(limit, 9.97, 0.005, "largest net coding gain, dB");
  // Net coding gain at an output error rate of 1e-15 and distance from capacity, dB, as printed; the sum is the limit.
  for (const [gain, distance] of [[6.2, 3.77], [8.99, 0.98], [8.67, 1.3], [8.5, 1.47], [9.41, 0.56]]) near(limit - gain, distance, 0.01, `code with ${gain} dB`);
});

test("pinhole for a spatial filter: OptoSigma, Technical note on holders, cases A and B, https://www.optosigma.com/us_en/product-guides/opto-mecanics/holders-technical-note", () => {
  const page = (inputBeamDiam: number, focalLength: number, pinhole: number) =>
    run("/wave-optics/spatial-filter", { wavelength: 632.8, inputBeamDiam, focalLength, m2: 1, pinhole });
  // Printed: 24.2 and 26.7 µm, twice the focal spot, for beams of 0.6 and 1.0 mm through lenses of 9.00 and 16.56 mm.
  for (const [beam, lens, printed] of [[600, 9, 24.2], [1000, 16.56, 26.7]]) {
    near(2 * page(beam, lens, 10).focalSpotDiameter, printed, 0.05, `pinhole for a ${beam} µm beam, µm`);
    near(100 - page(beam, lens, printed).transmission, 0.03, 0.005, "loss at twice the spot, %");
    // Printed as about 15 %; 13.5 % here.
    near(100 - page(beam, lens, page(beam, lens, 10).focalSpotDiameter).transmission, 15, 2, "loss at the size of the spot, %");
  }
});

test("phase of light reflected by a transparent film on silver: Schulz and Scheibner 1950, J. Opt. Soc. Am. 40, 761, Fig. 7, measured", () => {
  // Silver at 589 nm: 0.18 + 3.64i, printed under Fig. 2. Thickness in half wavelengths and phase in turns, read from the figure.
  // The phase is the one of the coated silver less the one of bare silver, both seen from the silver surface.
  const LIMIT = 3; // quarter waves, the largest thickness the page takes; the function behind it does the rest.
  const argR = (nFilm: number, halfWaves: number) => {
    const quarterWaves = 2 * nFilm * halfWaves;
    return quarterWaves <= LIMIT
      ? run("/thin-film/phase-shift-coating", { nFilm, nSubstrate: 0.18, kSubstrate: 3.64, designWl: 589, fractionalThickness: quarterWaves }).argR
      : (phaseShiftAtDesign(1, nFilm, 0.18, 589e-9, quarterWaves, 3.64).argR * 180) / Math.PI;
  };
  const difference = (nFilm: number, halfWaves: number, turns: number) => {
    const d = argR(nFilm, halfWaves) - argR(nFilm, 0) - 360 * (halfWaves + turns);
    return d - 360 * Math.round(d / 360);
  };
  const films: [string, number, number, [number, number][]][] = [
    ["magnesium fluoride", 1.39, 8, [[0.303, 0.143], [0.377, 0.209], [0.583, 0.272], [0.708, 0.276], [1.002, 0.409], [1.1, 0.493], [1.37, 0.559]]],
    ["cryolite", 1.34, 3, [[0.496, 0.238], [1, 0.351], [1.248, 0.495], [1.301, 0.5], [1.412, 0.501]]],
    // The paper says that these films were not uniform with thickness.
    ["zinc sulphide", 2.35, 30, [[0.615, 1.003], [0.713, 1.111], [0.858, 1.129], [0.992, 1.39], [1.003, 1.424], [1.152, 1.686], [1.263, 1.711], [1.619, 2.284]]],
  ];
  for (const [name, n, tolerance, points] of films) for (const [t, turns] of points) near(difference(n, t, turns), 0, tolerance, `${name}, ${t} half wavelengths, degrees`);
});

test("solar cell cover with an ultraviolet and an infrared mirror: US patent 5,449,413 (1995), Tables I, III and IV, Figs. 5 and 8, measured", () => {
  // Checks the film calculation and the sum over the two faces that the solar protection page uses. The page builds its own
  // quarter-wave stacks and cannot take these layers, so the page itself is not compared.
  const nm = [200, 500, 800, 1100, 1400];
  const silica = [1.47, 1.459, 1.45, 1.45, 1.45];
  const tantala = [2.38, 2.109, 2.026, 2.02, 2.02];
  const index = (values: number[], w: number) => {
    const i = Math.min(3, Math.floor((w - 200) / 300));
    return values[i] + ((values[i + 1] - values[i]) * (w - nm[i])) / 300;
  };
  // Thicknesses in nm from the air side, silica first. The last silica layer of Table III was left out of the coatings (column 8).
  const ultraviolet = [124.87, 24.26, 49.05, 33.44, 48.71, 33.44, 48.71, 33.44, 48.71, 33.44, 47, 30.03, 54.03, 20.61, 59.35, 7.77];
  const infrared = [
    82.82, 23.78, 11.39, 71, 20.24, 18.64, 165.48, 16.97, 18.58, 86.96, 18.58, 16.97, 161.56, 16.97, 18.58, 86.96, 18.58, 16.97,
    161.56, 16.97, 18.58, 86.96, 18.58, 16.97, 161.56, 16.97, 18.58, 86.95, 18.58, 16.97, 165.48, 18.2, 21.43, 116.21, 25.34, 14.85,
  ];
  const face = (layers: number[], w: number) => stackResponse({
    incident: 1,
    layers: layers.map((d, i) => ({ n: index(i % 2 ? tantala : silica, w), thickness: d * 1e-9 })),
    substrate: { n: index(silica, w) },
  }, w * 1e-9).R;
  const cover = (front: number[]) => {
    const T = (w: number) => incoherentLosslessFaces(face(front, w), face(infrared, w)).T;
    const grid = Array.from({ length: 1001 }, (_, i) => 400 + i);
    const values = grid.map(T);
    const lowest = Math.min(...values);
    const centre = grid[values.indexOf(lowest)];
    return {
      lowest, centre,
      shortEdge: grid.findIndex((_, i) => values[i] < 0.5) + 400,
      longEdge: grid.findIndex((w, i) => w > centre && values[i] > 0.5) + 400,
      visible: values.slice(0, 501).reduce((a, b) => a + b, 0) / 501,
    };
  };
  // Fig. 5: infrared mirror alone, other face bare. Read from the figure: 10 % at 1095 nm, half transmitted at 965 and 1245 nm.
  const alone = cover([]);
  near(alone.lowest, 0.1, 0.01, "infrared mirror, lowest transmittance");
  near(alone.centre, 1095, 10, "infrared mirror, centre, nm");
  near(alone.shortEdge, 965, 10, "infrared mirror, short edge, nm");
  near(alone.longEdge, 1245, 15, "infrared mirror, long edge, nm");
  // Fig. 8: both mirrors. Read from the figure: 10 % at 1135 nm, half at 1000 and 1305 nm, about 96 % on average from 400 to 900 nm.
  // That band lies 4 % longer than in Fig. 5 for the same printed layers, and so does the patent's own calculation in Fig. 7.
  const both = cover(ultraviolet);
  near(both.lowest, 0.1, 0.01, "both mirrors, lowest transmittance");
  near(both.shortEdge, 1000, 40, "both mirrors, short edge, nm");
  near(both.longEdge, 1305, 55, "both mirrors, long edge, nm");
  near(both.visible, 0.96, 0.02, "both mirrors, mean from 400 to 900 nm");
});

test("boxcar gate: the optimum width for a Gaussian in white noise", () => {
  // Novak et al. 2020, Astrophys. J. 904, 131, appendix A. A Gaussian line summed over ±nσ in white noise has its best
  // signal-to-noise ratio at n = 1.4, a total width of 2.8σ or about 1.2 times the FWHM, which holds 84 % of the flux.
  const fwhm = 500;
  const sigma = fwhm / (2 * Math.sqrt(2 * Math.log(2)));
  const best = run("/detectors/boxcar-integrator", { pulseWidth: fwhm, gateWidth: fwhm });
  near(best.optimalGate / sigma, 2.8, 0.05, "total width in σ");
  near(best.optimalGateRatio, 1.2, 0.05, "width over FWHM");
  // Share of the pulse inside the gate: mean signal times gate width, over the area of the pulse (peak 1 mV).
  const gated = run("/detectors/boxcar-integrator", { pulseWidth: fwhm, gateWidth: best.optimalGate, signalPeak: 1 });
  near((gated.gateSignal * best.optimalGate) / (sigma * Math.sqrt(2 * Math.PI)), 0.84, 0.005, "share of the pulse");
});

test("silicon photodiode: capacitance of a 10 × 10 mm diode depleted over 0.3 mm (not counted as a comparison)", () => {
  // Hamamatsu, Si PIN photodiodes S3590 series, data sheet KPIN1052E12 (Jul. 2023), p. 1: area 10 × 10 mm, depletion
  // layer 0.3 mm, terminal capacitance 40 pF at 70 V and 1 MHz, 25 °C. The page gives the junction alone, 35.1 pF:
  // the terminal value also holds the edge of the junction and the package.
  const diode = run("/detectors/silicon-photodiode", { temperature: 298.15, depletionWidth: 300, area: 100 });
  near(diode.capacitance, 35.1, 0.05, "capacitance, pF");
  near(diode.capacitance / 40, 0.88, 0.005, "junction/terminals");
});

test("silicon and InGaAs: responsivity and dark current of two catalogue photodiodes at 25 °C (not counted as a comparison)", () => {
  // The page has one fixed structure for each material, so it is up to 18 % away from typical catalogue values.
  const at = (wavelength: number, area: number) =>
    run("/detectors/si-vs-ingaas", { wavelength, area, temperature: 298.15 });
  // Hamamatsu, Si PIN photodiodes S1223 series, data sheet KPIN1050E02 (Feb. 2013), p. 1: S1223, 6.6 mm².
  // Wavelength in nm, typical value and value here, A/W.
  const silicon: [number, number, number][] = [[660, 0.45, 0.506], [780, 0.52, 0.591], [830, 0.54, 0.613], [960, 0.6, 0.495]];
  for (const [nm, published, site] of silicon) {
    near(at(nm, 6.6).siResponsivity, site, 0.001, `Si at ${nm} nm, A/W`);
    assert.ok(Math.abs(site / published - 1) > 0.12 && Math.abs(site / published - 1) < 0.18, `Si at ${nm} nm, difference`);
  }
  // Dark current 0.1 nA typical and 10 nA at most, at 20 V. Here 0.18 nA.
  const si = at(960, 6.6).siDark * 1e9;
  assert.ok(si > 0.1 && si < 10, `Si dark current ${si} nA`);
  // Hamamatsu, InGaAs PIN photodiodes G12180 series, data sheet KIRD1121E11 (Feb. 2024), p. 2: G12180-010A, 1 mm across.
  // Typical 0.9 A/W at 1.3 µm and 1.1 A/W at 1.55 µm. Here 0.991 and 1.021 A/W.
  const area = Math.PI / 4;
  near(at(1300, area).ingaasResponsivity, 0.991, 0.001, "InGaAs at 1300 nm, A/W");
  near(at(1550, area).ingaasResponsivity, 1.021, 0.001, "InGaAs at 1550 nm, A/W");
  // Dark current 0.8 nA typical and 4 nA at most, at 5 V. Here 2.1 nA.
  const ingaas = at(1550, area).ingaasDark * 1e9;
  assert.ok(ingaas > 0.8 && ingaas < 4, `InGaAs dark current ${ingaas} nA`);
});

test("channel photomultiplier: dark current from the dark count rate and the gain (not counted as a comparison)", () => {
  // PerkinElmer Optoelectronics, Channel Photomultiplier, DS-291 Rev A (2001), p. 3: a bialkali cathode has typically
  // 10 dark counts per second, and 20 pA of dark current at a gain of 10⁷. Here 16.0 pA.
  // Page 2 also gives 3 pA at a gain of 10⁶, without naming the cathode, so that one is not compared.
  const tube = run("/detectors/channel-photomultiplier", { darkCountRate: 10, channelGain: 1e7 });
  near(tube.darkCurrent * 1e12, 16.02, 0.01, "dark current, pA");
});

test("dye laser resonator: stability range and waist of two published cavities", () => {
  // Only the empty cavity is compared, not the threshold, the gain or the output power.
  // H. W. Kogelnik, E. P. Ippen, A. Dienes and C. V. Shank, Astigmatically compensated cavities for CW dye lasers, IEEE J.
  // Quantum Electron. 8, 373 (1972), p. 374: a mirror and a lens of 5 cm with the flat output mirror 190 cm behind the lens.
  // Eqs. (1) to (3) turn it into two mirrors. Printed: stable over 2S = 1.3 mm, and at the middle of that range the waist is
  // S²/R₁ = 8.5 µm away from the centre of curvature of mirror 1. Here 1.351 mm and 9.1 µm: 8.5 µm follows from the rounded 1.3 mm.
  const [R1, f, d2] = [50, 50, 1900];
  const folded = (delta: number) =>
    run("/wave-optics/dye-laser-resonator", { cavityLength: R1 + f + delta - (d2 * f) / (d2 - f), R1, R2: (-f * f) / (d2 - f) });
  const stable = (delta: number) => { const { g1g2 } = folded(delta); return g1g2 > 0 && g1g2 < 1; };
  const range = 1.351;
  near(range, 1.3, 0.06, "stability range, mm");
  assert.deepEqual([-0.001, 0.001, range - 0.001, range + 0.001].map(stable), [false, true, true, false]);
  near((R1 - folded(range / 2).waistPosition) * 1000, 8.5, 0.7, "waist from the centre of curvature, µm");

  // S. A. Tuccio and F. C. Strome, Jr., Design and operation of a tunable continuous dye laser, Appl. Opt. 11, 64 (1972), p. 65:
  // a flat mirror and one of 30 cm, a waist of 6 µm at 600 nm. Printed: the spacing is about 30 cm, and the waist changes by
  // −2 × 10³ of itself per millimetre. Here −2.11 × 10³.
  const D = 299.99988156;
  const waist = (cavityLength: number) => run("/wave-optics/dye-laser-resonator", { wavelength: 600, cavityLength, R1: 0, R2: 300 }).waist;
  near(waist(D), 6, 0.005, "waist, µm");
  near((waist(D + 1e-5) - waist(D - 1e-5)) / 2e-5 / waist(D), -2000, 150, "relative change of the waist per mm");
});
