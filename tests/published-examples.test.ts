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
