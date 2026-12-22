// Worked examples and tables from documents we read, against the calculators as the pages and the API run them. Each expected
// value is the printed one; the tolerance covers its rounding. Where the printed value and the site disagree, the comment says so.
import test from "node:test";
import assert from "node:assert/strict";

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
