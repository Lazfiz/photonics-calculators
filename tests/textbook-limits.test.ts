/**
 * Simple limits every textbook agrees on, for every category, through the schema that the page and the API share: zero
 * length, zero loss, equal indices, normal incidence, no light. The expected numbers are written out here, not taken
 * from the calculators.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

/** null = the quantity does not exist in this limit (and the result must say why). */
type Limit = [what: string, href: string, inputs: Record<string, number | string>, expect: Record<string, number | null>];

function run(href: string, inputs: Record<string, number | string>) {
  const schema = schemas.find((s) => s.href === href);
  assert.ok(schema, href);
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  assert.ok(parsed.ok, `${href}: ${parsed.ok ? "" : parsed.error}`);
  return runSchema(schema, parsed.values);
}

/** Reflectance of a bare interface at normal incidence. */
const fresnel = (n1: number, n2: number) => ((n1 - n2) / (n1 + n2)) ** 2;
const SQRT2 = Math.sqrt(2);

const LIMITS: Record<string, Limit[]> = {
  "fiber-optics": [
    ["aligned beam: no offset or tilt loss", "/fiber-optics/coupling-efficiency", { lateralOffset: 0, angularMisalign: 0 }, { offsetFactor: 100, tiltFactor: 100 }],
    ["identical fibres in contact", "/fiber-optics/splice-loss", { lateralOffset: 0, angularMisalign: 0, gap: 0 }, { totalLoss: 0 }],
    ["equal indices reflect nothing", "/fiber-optics/connector-return-loss", { n1: 1.447, n2: 1.447 }, { reflectance: 0, returnLoss: null }],
    ["glass to air, flat", "/fiber-optics/connector-return-loss", { n1: 1.5, n2: 1, angle: 0 }, { reflectedPower: 4 }],
    ["zero length couples nothing", "/fiber-optics/mode-coupling", { couplingLength: 0, inputPower: 2 }, { coupledPower: 0, throughPower: 2 }],
    ["phase matched, half a beat length", "/fiber-optics/mode-coupling", { couplingCoeff: 0.5, propConstDiff: 0, couplingLength: Math.PI * 1000, inputPower: 2 }, { coupledPower: 2, throughPower: 0, maxTransfer: 100 }],
    ["zero-length coupler", "/fiber-optics/fiber-coupler", { couplingLength: 0, excessLoss: 0 }, { couplingRatio: 0, throughPower: 0 }],
    ["no fibre, no dispersion", "/fiber-optics/dispersion-map", { lengthSMF: 0, lengthDCF: 0 }, { netDispersion: 0, residualSlope: 0 }],
    ["at the zero-dispersion wavelength", "/fiber-optics/chromatic-dispersion", { wavelength: 1310 }, { dispersion: 0, accumulated: 0, beta2: 0 }],
    ["empty link", "/fiber-optics/link-budget", { txPower: 3, fiberLength: 0, spliceCount: 0, connectorCount: 0 }, { channelLoss: 0, receivedPower: 3 }],
    ["round, stress-free core", "/fiber-optics/birefringence-fiber", { ellipticity: 1, stressB: 0 }, { totalB: 0, beatLength: null }],
    ["3 dB loop mirror reflects everything", "/fiber-optics/fiber-loop-mirror", { couplingRatio: 50, loss: 0 }, { reflectance: 100, transmittance: 0 }],
    ["loop mirror without coupling transmits everything", "/fiber-optics/fiber-loop-mirror", { couplingRatio: 0, loss: 0 }, { reflectance: 0, transmittance: 100 }],
  ],
  imaging: [
    ["MTF at zero frequency", "/imaging/mtf", { nu: 0, defocus: 0 }, { inFocusMtf: 1, strehlExact: 1, strehlParaxial: 1 }],
    ["MTF at half the cutoff: 2/3 − √3/(2π)", "/imaging/mtf", { nu: 0.5, defocus: 0 }, { inFocusMtf: 2 / 3 - Math.sqrt(3) / (2 * Math.PI), otfExact: 2 / 3 - Math.sqrt(3) / (2 * Math.PI) }],
    ["MTF at the cutoff", "/imaging/mtf", { nu: 1 }, { inFocusMtf: 0 }],
    ["perfect wavefront", "/imaging/strehl-ratio", { wfeNm: 0 }, { exact: 1, marechal: 1 }],
    ["afocal pair: no power, |m| = f₂/f₁ in size", "/imaging/afocal", { f1Mm: 100, f2Mm: 200, separationMm: 300, beamDiameterMm: 5 }, { afocalSpacing: 300, matrixC: 0, matrixA: -2, outputBeam: 10 }],
    ["object with the index of its medium", "/imaging/contrast-methods", { dnSample: 0 }, { phi: 0, phaseContrast: 0, dicPlus: 0, dicMinus: 0 }],
    ["shot noise alone: SNR = √N", "/imaging/signal-to-noise", { signalPhotons: 10000, quantumEfficiency: 1, backgroundPhotons: 0, readNoise: 0, darkCurrent: 0 }, { snr: 100, shareSignal: 100 }],
    ["critical angle n₂/n₁ = 1/2", "/imaging/tirf", { n1: 2, n2: 1, theta: 60 }, { criticalAngle: 30 }],
  ],
  "laser-safety": [
    ["no expansion", "/laser-safety/beam-expander", { expansion: 1, beamDia: 3 }, { outputDiameter: 3, reduction: 1, divergenceFactor: 1 }],
    ["100 % duty cycle is CW", "/laser-safety/peak-power", { avgPower: 7, dutyCycle: 100 }, { peakRectangular: 7 }],
    ["Gaussian peak is twice the mean", "/laser-safety/power-density", { power: Math.PI / 4, diameter: 10 }, { avgIrradiance: 1, peakIrradiance: 2 }],
    ["no light, no hazard distance", "/laser-safety/nohd", { power: 0 }, { nohd: 0 }],
    ["a black surface scatters nothing", "/laser-safety/diffuse-reflection", { surfaceReflectance: 0 }, { irradiance: 0, ratio: 0, hazardDistance: 0 }],
    ["no light needs no filter", "/laser-safety/optical-density", { power: 0 }, { od: 0 }],
  ],
  polarization: [
    ["equal indices", "/polarization/fresnel-polarization", { n1: 1.5, n2: 1.5, k2: 0, thetaIDeg: 40 }, { Rs: 0, Rp: 0, Ts: 1, Tp: 1, thetaT: 40 }],
    ["normal incidence", "/polarization/fresnel-polarization", { n1: 1, n2: 1.5, k2: 0, thetaIDeg: 0 }, { Rs: 0.04, Rp: 0.04, Ts: 0.96, Tp: 0.96 }],
    ["Brewster's angle arctan √3 = 60°", "/polarization/fresnel-polarization", { n1: 1, n2: Math.sqrt(3), k2: 0, thetaIDeg: 60 }, { brewster: 60, Rp: 0, Tp: 1, Rs: 0.25 }],
    ["no retardance leaves 45° light alone", "/polarization/retarder", { retardanceDeg: 0, fastAxisDeg: 0, inputPolDeg: 45 }, { S0: 1, S1: 0, S2: 1, S3: 0 }],
    ["half-wave plate turns 45° to −45°", "/polarization/retarder", { retardanceDeg: 180, fastAxisDeg: 0, inputPolDeg: 45 }, { S0: 1, S1: 0, S2: -1, S3: 0 }],
    ["n_e = n_o", "/polarization/birefringence", { crystal: "custom", no: 1.6, ne: 1.6 }, { dn: 0, waves: 0 }],
    ["equal absorbances", "/polarization/circular-dichroism", { AL: 1, AR: 1 }, { dA: 0, theta: 0, g: 0 }],
    ["along the optic axis: no walk-off", "/polarization/double-refraction", { axisAngle: 0, angleOfIncidence: 0 }, { walkoff: 0, separation: 0, retardance: 0 }],
    ["optic axis in the face: no walk-off", "/polarization/double-refraction", { axisAngle: 90, angleOfIncidence: 0 }, { walkoff: 0, separation: 0 }],
    ["no solute", "/polarization/optical-activity", { concentration: 0, inputAzimuth: 25 }, { observedRotation: 0, outputAzimuth: 25 }],
    ["prism of an isotropic glass", "/polarization/birefringent-polarizer", { crystal: "custom", nO: 1.5, nE: 1.5 }, { separation: 0 }],
  ],
  spectroscopy: [
    ["empty cell", "/spectroscopy/lambert-beer-law", { concentration: 0, alpha: 0 }, { absorbance: 0, transmittance: 100, slabTransmittance: 100, slabLossDb: 0 }],
    ["one absorbance unit is 10 %", "/spectroscopy/lambert-beer-law", { concentration: 0.001, extinctionCoeff: 1000, pathLength: 1 }, { absorbance: 1, transmittance: 10 }],
    ["mirrors that reflect nothing", "/spectroscopy/etalon-fsr", { R: 0 }, { coefficientOfFinesse: 0, contrast: 1 }],
    ["free spectral range c/(2nd) at 1 mm", "/spectroscopy/etalon-fsr", { n: 1, d: 1000, theta: 0 }, { fsrFrequency: 149.896229 }],
    ["no stray light", "/spectroscopy/stray-light", { strayLightRatio: 0, absorbance: 2 }, { measuredAbsorbance: 2, absorbanceError: 0, measuredTransmittance: 0.01 }],
    ["a sample that is not there", "/spectroscopy/terahertz-spectroscopy", { model: "constant", refractiveIndex: 1, absorptionCoeff: 0 }, { transmission: 100, delay: 0, extractedN: 1 }],
    ["slab of index 1", "/spectroscopy/optical-path-length", { material: "custom", refractiveIndex: 1, groupIndex: 1, physicalLength: 3 }, { opl: 3, opdVacuum: 0, opdInsertion: 0, extraGroupDelay: 0 }],
    ["pump off", "/spectroscopy/pump-probe", { fluence: 0 }, { excitedFraction: 0, frontFaceFraction: 0 }],
    ["sample = reference", "/spectroscopy/fluorescence-quantum-yield", { sampleInt: 9, refInt: 9, sampleAbs: 0.1, refAbs: 0.1, refQY: 0.5 }, { quantumYield: 0.5, quantumYieldLinear: 0.5 }],
  ],
  "thin-film": [
    ["n_film = √(n₀n_s): no reflection", "/thin-film/single-ar", { nIncident: 1, nFilm: 1.5, nSubstrate: 2.25, angle: 0 }, { reflectance: 0, optimalNFilm: 1.5 }],
    ["film of the substrate's index", "/thin-film/single-ar", { nIncident: 1, nFilm: 1.5, nSubstrate: 1.5, angle: 0 }, { reflectance: 4 }],
    ["no coating", "/thin-film/hard-coating", { thickness: 0, nSub: 1.5 }, { R0: 4, bare: 4 }],
    ["no index step", "/thin-film/dielectric-stack", { nH: 1.5, nL: 1.5, nSub: 1.5, nInc: 1.5 }, { peakReflectance: 0 }],
    ["one quarter-wave pair: ((n_H² n₀ − n_L² n_s)/(sum))²", "/thin-film/dielectric-stack", { nH: 2, nL: 1.5, nSub: 1.5, nInc: 1, numPairs: 1 }, { peakReflectance: 100 * ((1 - 1.5 * (2 / 1.5) ** 2) / (1 + 1.5 * (2 / 1.5) ** 2)) ** 2 }],
    ["no film", "/thin-film/spectrophotometry", { thickness: 0, nSub: 1.5, angleDeg: 0 }, { R: 0.04, T: 0.96, A: 0 }],
    ["half-wave film is absent", "/thin-film/partial-reflector", { thicknessRatio: 2, nFilm: 2, nSub: 1.5, nInc: 1 }, { thisFilmR: 4 }],
    ["graded from air to air", "/thin-film/gradient-index", { nSub: 1, nInc: 1, nSurface: 1 }, { reflectance: 0, transmittance: 100 }],
    ["normal incidence: no shift", "/thin-film/angle-shift", { angle: 0, designWl: 550 }, { effectiveWavelength: 550, blueShift: 0 }],
  ],
  "wave-optics": [
    ["at the waist", "/wave-optics/gaussian-beam", { waist: 10, z: 0 }, { beamRadius: 10, gouyPhase: 0, wavefrontRadius: null }],
    ["one Rayleigh range away", "/wave-optics/gaussian-beam", { wavelength: 1000, waist: 1000, z: Math.PI * 1000 }, { rayleighRange: Math.PI * 1000, beamRadius: 1000 * SQRT2, gouyPhase: 45, wavefrontRadius: 2000 * Math.PI }],
    ["pump off", "/wave-optics/four-wave-mixing", { pumpPower: 0 }, { signalGain: 1, idlerPower: 0 }],
    ["pump off, lossy fibre: 10 dB down", "/wave-optics/four-wave-mixing", { pumpPower: 0, fiberLoss: 10, fiberLength: 1000 }, { signalGain: 0.1, idlerPower: 0 }],
    ["pump off", "/wave-optics/optical-parametric-amplifier", { peakPower: 0, seedPower: 3 }, { gain: 1, signalOut: 3, idlerOut: 0 }],
    ["no cavity, no delay", "/wave-optics/gires-tournois", { thickness: 0 }, { groupDelay: 0, gdd: 0, roundTripTime: 0 }],
    ["no light, no lens", "/wave-optics/kerr-lens", { peakPower: 0 }, { nonlinearPhase: 0, powerRatio: 0, focalLength: null }],
    ["no light, no broadening", "/wave-optics/self-phase-modulation", { pulseEnergy: 0 }, { peakPhase: 0, rmsBroadening: 1, maxFrequencyShift: 0 }],
    ["group index of the background", "/wave-optics/slow-light", { model: "index", nGroup: 1.5, nBase: 1.5 }, { excessDelay: 0, groupVelocity: 299792458 / 1.5 }],
    ["pinhole far wider than the focus", "/wave-optics/spatial-filter", { pinhole: 100000 }, { transmission: 100 }],
  ],
  "free-space-comms": [
    ["no rain", "/free-space-comms/rain-attenuation", { rainRate: 0 }, { pathAttenuation: 0, transmittance: 100 }],
    ["point receiver: no averaging", "/free-space-comms/aperture-averaging", { rxDiameter: 0 }, { factorHardPlane: 1, factorGaussianPlane: 1, factorAndrewsPlane: 1, reductionDb: 0 }],
    ["perfect pointing", "/free-space-comms/pointing-loss", { jitterRMS: 0, misalign: 0 }, { pointingLoss: 0 }],
    ["clear link of zero length", "/free-space-comms/quantum-key-distribution", { range: 0, fixedLoss: 0 }, { lossDb: 0, etaChannel: 1 }],
    ["one receiver: no diversity gain", "/free-space-comms/diversity-reception", { numRx: 1 }, { diversityGain: 0 }],
    ["no air", "/free-space-comms/link-budget", { atmosphere: 0 }, { atmosphericLoss: 0 }],
    ["receiver far wider than the beam", "/free-space-comms/geometric-loss", { txBeamDivergence: 0.1, range: 0.001, txAperture: 1, rxAperture: 100 }, { topHatLoss: 0, gaussianLoss: 0, gaussianCaptured: 100 }],
  ],
  materials: [
    ["no voltage between crossed polarizers", "/materials/electro-optic", { voltage: 0 }, { field: 0, retardation: 0, transmission: 0 }],
    ["no stress", "/materials/photoelastic", { stress: 0 }, { deltaN: 0, retardance: 0 }],
    ["no temperature change", "/materials/thermal-expansion", { dT: 0 }, { dL: 0, strain: 0, siDL: 0 }],
    ["no thickness", "/materials/x-ray-optics", { thickness: 0 }, { transmission: 100 }],
    ["weak light sees no two-photon loss", "/materials/two-photon-absorption", { intensity: 0 }, { transmission: 100, loss: 0 }],
    ["pump off", "/materials/nonlinear-crystals", { pumpPower: 0 }, { shgPower: 0 }],
    ["no dose", "/materials/radiation-damage", { dose: 0 }, { attenuation: 0, transmission: 100 }],
    ["no drive", "/materials/acousto-optic", { power: 0 }, { efficiency: 0 }],
    ["no light", "/materials/nonlinear-index", { intensity: 0 }, { deltaN: 0, phase: 0 }],
  ],
  detectors: [
    ["unit gain adds no noise", "/detectors/excess-noise", { gain: 1, kFactor: 0.3 }, { excessNoise: 1 }],
    ["k = 1: F = M", "/detectors/excess-noise", { gain: 50, kFactor: 1 }, { excessNoise: 50 }],
    ["k = 0: F = 2 − 1/M", "/detectors/excess-noise", { gain: 50, kFactor: 0 }, { excessNoise: 1.98 }],
    ["no bias, no multiplication", "/detectors/avalanche-gain", { biasVoltage: 0 }, { gain: 1, excessNoise: 1 }],
    ["absolute zero", "/detectors/thermal-noise", { temperature: 0 }, { voltage: 0, current: 0, power: 0 }],
    ["dark", "/detectors/shot-noise", { photocurrent: 0 }, { iShot: 0 }],
    ["Rτ = 1: half the counts are lost", "/detectors/spad-dead-time", { mode: "nonparalyzable", deadTime: 100, trueRate: 10 }, { measuredRate: 5, countLoss: 50 }],
    ["Rτ = 1, paralyzable: 1/e survives", "/detectors/spad-dead-time", { mode: "paralyzable", deadTime: 100, trueRate: 10 }, { measuredRate: 10 / Math.E }],
    ["no traps", "/detectors/afterpulsing", { trapEfficiency: 0, trapEfficiency2: 0 }, { afterpulseProbability: 0, afterpulseRate: 0 }],
    ["full square pixel at Nyquist: 2/π", "/detectors/modulation-transfer", { diffusionLength: 0, opticalBlur: 0, fillFactor: 1 }, { mtfNyquist: 200 / Math.PI }],
    ["one electron per photon at hc/λ = 1 eV", "/detectors/responsivity", { quantumEfficiency: 1, wavelength: 1239.8419843320026 }, { responsivity: 1, idealResponsivity: 1 }],
  ],
  "spatial-light-modulators": [
    ["black pixel", "/spatial-light-modulators/dmd-timing", { bits: 8, grey: 0 }, { onTime: 0, onFraction: 0 }],
    ["white pixel, no dark time", "/spatial-light-modulators/dmd-timing", { bits: 8, grey: 255, dark: 0 }, { onFraction: 100 }],
    ["two pixels per period: λ/(2p) = 1/40", "/spatial-light-modulators/lcos-beam-steering", { period: 2, pitch: 10, wavelength: 500 }, { angle: (Math.asin(0.025) * 180) / Math.PI, maxAngle: (Math.asin(0.025) * 180) / Math.PI }],
    ["flat mirrors' law: the on-state reflection at θ = 24° for 12° mirrors leaves along the normal", "/spatial-light-modulators/dmd-diffraction", { state: "on", tilt: 12, incidence: 24 }, { onAngle: 0 }],
  ],
};

const close = (actual: number, expected: number) => Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected));

for (const [category, limits] of Object.entries(LIMITS)) {
  test(`textbook limits: ${category}`, () => {
    const wrong: string[] = [];
    for (const [what, href, inputs, expect] of limits) {
      const result = run(href, inputs);
      for (const [key, expected] of Object.entries(expect)) {
        const actual = result.outputs[key];
        assert.notEqual(actual, undefined, `${href} has no output ${key}`);
        const ok = expected === null ? actual === null && result.warnings.length > 0 : actual !== null && close(actual, expected);
        if (!ok) wrong.push(`${href} (${what}): ${key} = ${actual}, expected ${expected}`);
      }
    }
    assert.deepEqual(wrong, []);
  });
}

test("textbook limits: every category has some", () => {
  assert.deepEqual(Object.keys(LIMITS).sort(), [...new Set(schemas.map((s) => s.href.split("/")[1]))].sort());
});

test("Fresnel, wire grid and film on a substrate: R + T + A = 1", () => {
  for (const thetaIDeg of [0, 30, 60, 89]) {
    const { Rs, Rp, Ts, Tp } = run("/polarization/fresnel-polarization", { n1: 1, n2: 1.8, k2: 0, thetaIDeg }).outputs as Record<string, number>;
    assert.ok(close(Rs + Ts, 1) && close(Rp + Tp, 1), `${thetaIDeg}°`);
  }
  const w = run("/polarization/wire-grid", {}).outputs as Record<string, number>;
  assert.ok(close(w.tPar + w.rPar + w.aPar, 1) && close(w.tPerp + w.rPerp + w.aPerp, 1));
  const f = run("/thin-film/spectrophotometry", { kFilm: 0.2, thickness: 300 }).outputs as Record<string, number>;
  assert.ok(close(f.R + f.T + f.A, 1) && f.A > 0);
  assert.ok(close(run("/thin-film/hard-coating", { nSub: 1.7 }).outputs.bare as number, 100 * fresnel(1, 1.7)));
});
