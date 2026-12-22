/**
 * Pages that compute the same quantity must give the same number for the same inputs. Each set runs several calculators
 * through their schemas (the path the API takes) and compares the SI values. Different definitions (Abbe's λ/(2NA)
 * against the Airy FWHM, Petermann II against Marcuse's fit) are separate sets.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

type Values = Record<string, number | string>;
type Member = readonly [href: string, inputs: Values, output: string | ((si: Record<string, number>) => number)];

const byHref = new Map(schemas.map((s) => [s.href, s]));

function value([href, inputs, output]: Member): number {
  const schema = byHref.get(href);
  assert.ok(schema, `${href}: no schema`);
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  assert.ok(parsed.ok, `${href}: ${parsed.ok ? "" : parsed.error}`);
  const si = runSchema(schema, parsed.values).si as Record<string, number>;
  return typeof output === "string" ? si[output] : output(si);
}

const SMF = { coreIndex: 1.4494, claddingIndex: 1.444037 };
const RESONATOR = { R1: 100, R2: 500 };
const QUARTZ = { wavelength: 589 };

/** [quantity, relative tolerance, members] */
const SETS: readonly (readonly [string, number, readonly Member[]])[] = [
  // The Raman gain is 1/λ-scaled on one page and an input rounded to three digits on the other.
  ["SRS threshold, 80 km of SMF at 1550 nm", 1e-3, [
    ["/fiber-optics/srs-threshold", { fiberLength: 80 }, "thresholdCopolarized"],
    ["/fiber-optics/nonlinear-effects", {}, (si) => 10 ** (si.srsThreshold / 10) * 1e-3], // dBm
  ]],
  ["Airy FWHM, NA 0.95, 550 nm", 1e-9, [
    ["/imaging/airy-disk", { na: 0.95 }, "fwhm"],
    ["/imaging/psf-calculator", { na: 0.95, refractiveIndex: 1 }, "lateralFwhm"],
    ["/imaging/confocal-resolution", { na: 0.95, refractiveIndex: 1 }, "widefieldLateral"],
    ["/imaging/light-sheet", { naDet: 0.95, emission: 550 }, "lateralFwhm"],
    ["/imaging/resolution", { na: 0.95 }, "fwhm"],
    ["/imaging/3d-reconstruction", { na: 0.95, method: "widefield" }, "lateral"],
  ]],
  ["Abbe's λ/(2NA), NA 0.95, 550 nm", 1e-9, [
    ["/imaging/airy-disk", { na: 0.95 }, "abbeLimit"],
    ["/imaging/resolution", { na: 0.95 }, "abbe"],
    ["/imaging/super-resolution", { na: 0.95, wavelength: 550 }, "abbe"],
    ["/imaging/cleared-tissue", { na: 0.95, wavelength: 550 }, "lateral"],
    ["/imaging/structured-illumination", { na: 0.95, emission: 550 }, "widefieldResolution"],
    ["/imaging/palm-storm", { na: 0.95, wavelength: 550 }, "diffraction"],
    ["/imaging/deconvolution", { na: 0.95 }, "passbandPeriod"],
  ]],
  // 0.61 λ/NA against the zero of J₁ (0.60983 λ/NA).
  ["Airy radius, NA 0.95, 550 nm", 5e-4, [
    ["/imaging/airy-disk", { na: 0.95 }, "airyRadius"],
    ["/imaging/psf-calculator", { na: 0.95, refractiveIndex: 1 }, "airyRadius"],
    ["/imaging/resolution", { na: 0.95 }, "rayleigh"],
    ["/imaging/super-resolution", { na: 0.95, wavelength: 550 }, "rayleigh"],
    ["/imaging/deconvolution", { na: 0.95 }, "rayleighDistance"],
    ["/imaging/illumination", { objNa: 0.95, condenserNa: 0.95 }, "rayleighResolution"],
  ]],
  ["Axial FWHM, NA 1.4, n 1.518, 550 nm", 1e-9, [
    ["/imaging/psf-calculator", {}, "axialFwhm"],
    ["/imaging/confocal-resolution", {}, "widefieldAxial"],
    ["/imaging/super-resolution", { na: 1.4, wavelength: 550, n: 1.518 }, "axial"],
    ["/imaging/light-sheet", { naDet: 1.4, emission: 550, n: 1.518 }, "detectionAxialFwhm"],
    ["/imaging/cleared-tissue", { na: 1.4, wavelength: 550, nMedium: 1.518, nImm: 1.518 }, "axial"],
  ]],
  ["Two-photon axial FWHM, 800 nm, NA 0.8 (the sectioning page takes the emission-side wavelength λ_exc/2)", 1e-9, [
    ["/imaging/two-photon-microscopy", {}, "axial"],
    ["/imaging/multiphoton-depth", {}, "axial"],
    ["/imaging/second-harmonic-generation", {}, "axial"],
    ["/imaging/optical-sectioning-thickness", { wavelength: 400, na: 0.8, refractiveIndex: 1.33 }, "twoPhoton"],
  ]],
  ["OCT axial resolution in air, 1310 nm, 100 nm", 1e-9, [
    ["/imaging/low-coherence", { wavelengthNm: 1310, bandwidthNm: 100 }, "axialResolutionAir"],
    ["/imaging/optical-coherence", {}, "axialResolutionAir"],
  ]],
  ["Rayleigh range, 1064 nm, w₀ 1 mm", 1e-4, [
    ["/wave-optics/gaussian-beam", { wavelength: 1064, waist: 1000 }, "rayleighRange"],
    ["/wave-optics/hermite-gaussian", { wavelength: 1064, waist: 1000 }, "rayleighRange"],
    ["/wave-optics/mode-matching", { wavelength: 1064, w1: 1000 }, "rayleighRange1"],
    ["/laser-safety/nohd", { wavelength: 1064, beamDia: 2, divergence: 0.67738 }, "rayleighRange"],
    ["/wave-optics/filamentation", { wavelength: 1064, beamWaist: 1000, n0: 1 }, "rayleighRange"],
    ["/wave-optics/kerr-lens", { wavelength: 1064, beamWaist: 1000, n0: 1 }, "rayleighRange"],
  ]],
  ["Cavity waist, L 99 mm, R 100 / 500 mm, 632.8 nm", 1e-6, [
    ["/wave-optics/cavity-mode-spacing", { cavityLength: 99, ...RESONATOR, wavelength: 632.8 }, "waist"],
    ["/wave-optics/gas-laser-resonator", { tubeLength: 99, ...RESONATOR }, "waist"],
    ["/wave-optics/dye-laser-resonator", { wavelength: 632.8, cavityLength: 99, ...RESONATOR }, "waist"],
    ["/wave-optics/solid-state-laser-resonator", { wavelength: 632.8, L_cav: 99, ...RESONATOR, n_crystal: 1 }, "waist"],
  ]],
  ["Kerr coefficient γ of standard fibre", 1e-9, [
    ["/materials/nonlinear-index", {}, "gamma"],
    ["/fiber-optics/nonlinear-effects", {}, "gamma"],
    ["/wave-optics/four-wave-mixing", { coreArea: 80 }, "nonlinearCoefficient"],
  ]],
  ["Fibre V number, a 4.1 µm, NA 0.1246, 1550 nm", 1e-3, [
    ["/fiber-optics/v-number", {}, "V"],
    ["/fiber-optics/mode-field-diameter", {}, "V"],
    ["/fiber-optics/macro-bending-loss", {}, "V"],
    ["/fiber-optics/micro-bend", {}, "V"],
    ["/fiber-optics/fiber-characterization", SMF, "V"],
    ["/fiber-optics/bend-insensitive", {}, "smfV"],
  ]],
  ["Mode-field diameter, Marcuse's fit", 1e-3, [
    ["/fiber-optics/mode-field-diameter", {}, "mfdFit"],
    ["/fiber-optics/macro-bending-loss", {}, "mfd"],
    ["/fiber-optics/micro-bend", {}, "mfd"],
    ["/fiber-optics/fiber-characterization", SMF, "mfd"],
    ["/fiber-optics/bend-insensitive", {}, "smfMfd1550"],
  ]],
  ["Mode-field diameter, Petermann II", 1e-3, [
    ["/fiber-optics/mode-field-diameter", {}, "mfdPII"],
    ["/fiber-optics/fiber-characterization", SMF, "mfdPetermannII"],
    ["/fiber-optics/fiber-laser", { coreDiameter: 8.2, NA: 0.1246, laserWavelength: 1550, pumpWavelength: 1480 }, "modeFieldDiameter"],
    ["/fiber-optics/d-shaped-fiber", { coreDia: 8.2, n_clad: 1.444034 }, "mfd"],
  ]],
  ["Dispersion of G.652 fibre at 1550 nm", 1e-3, [
    ["/fiber-optics/chromatic-dispersion", {}, "dispersion"],
    ["/fiber-optics/fiber-characterization", {}, "dispersion"],
    ["/fiber-optics/nonzero-dispersion", {}, "smfDispersion"],
    ["/fiber-optics/fiber-delay-line", {}, "dispersion"],
    ["/fiber-optics/fiber-bandwidth", {}, "dispersion"],
    ["/fiber-optics/dispersion-shifted", { fiberType: "G652" }, "dispersion"],
  ]],
  ["Rytov variance, Cn² 1e-14", 1e-3, [
    ["/free-space-comms/scintillation", { cz: 1e-14 }, "rytovVariance"],
    ["/free-space-comms/aperture-averaging", { cn2: 1e-14 }, "rytovVariance"],
    ["/free-space-comms/fade-probability", { cn2: 1e-14 }, "rytovVariance"],
  ]],
  ["NOHD of a 5 mW green pointer", 1e-6, [
    ["/laser-safety/green-laser-pointer", {}, "nohd"],
    ["/laser-safety/nohd", { power: 5, beamDia: 1.5, divergence: 1.2 }, "nohd"],
  ]],
  ["NOHD of a 4 kW beam at 1070 nm", 1e-6, [
    ["/laser-safety/industrial-laser-safety", {}, "nohdDirect"],
    ["/laser-safety/nohd", { power: 4e6, wavelength: 1070, beamDia: 5, divergence: 2, exposure: 10 }, "nohd"],
  ]],
  ["Class 1 limit at 1064 nm", 1e-2, [
    ["/laser-safety/classification", { wavelength: 1064 }, "class1Max"],
    ["/laser-safety/enclosure-class", {}, "class1Limit"],
    ["/free-space-comms/wavelength-selection", {}, "limit1064"],
  ]],
  ["Silicon QE at 900 nm, 20 µm collecting width", 1e-9, [
    ["/detectors/quantum-efficiency", { probeWavelength: 900 }, "probeQe"],
    ["/detectors/si-vs-ingaas", { wavelength: 900 }, "siQe"],
  ]],
  ["Silicon band gap, 300 K", 1e-3, [
    ["/detectors/silicon-photodiode", { temperature: 300 }, "bandGap"],
    ["/materials/semiconductor-bandgap", {}, "egSi"],
  ]],
  ["Quartz birefringence, 589 nm", 1e-6, [
    ["/materials/birefringent-crystals", {}, "dn"],
    ["/materials/crystal-properties", { crystal: "quartz" }, "deltaN"],
    ["/polarization/birefringence", QUARTZ, "dn"],
    ["/polarization/waveplate-order", QUARTZ, "dn"],
    ["/polarization/waveplate-thickness", { wavelengthNm: 589 }, "absDn"],
  ]],
  ["Diamond index, 1550 nm", 1e-9, [
    ["/materials/diamond-optics", { wavelength: 1550 }, "n"],
    ["/materials/transparency-range", { material: "diamond" }, "n"],
  ]],
  ["Quarter-wave stack edge, 550 nm", 1e-3, [
    ["/thin-film/bragg-reflector", { designWavelength: 550 }, "bandShort"],
    ["/thin-film/dielectric-high-reflector", { designWl: 550 }, "zoneShort"],
    ["/thin-film/bandpass-filter", { centerWl: 550 }, "zoneShort"],
  ]],
  ["Blackbody exitance, 300 K", 1e-6, [
    ["/spectroscopy/blackbody", { temperature: 300 }, "exitance"],
    ["/thin-film/emissivity-control", {}, "blackbody"],
  ]],
];

for (const [quantity, tolerance, members] of SETS) {
  test(`${quantity}: ${members.length} pages agree`, () => {
    const reference = value(members[0]);
    assert.ok(Number.isFinite(reference) && reference !== 0, `${members[0][0]} gives ${reference}`);
    for (const member of members.slice(1)) {
      const v = value(member);
      assert.ok(Math.abs(v / reference - 1) <= tolerance, `${member[0]} gives ${v}, ${members[0][0]} gives ${reference}`);
    }
  });
}

test("the Airy FWHM is 0.5145 λ/NA, 2.9 % above Abbe's λ/(2NA)", () => {
  const fwhm = value(["/imaging/airy-disk", { na: 0.95 }, "fwhm"]);
  const abbe = value(["/imaging/airy-disk", { na: 0.95 }, "abbeLimit"]);
  assert.ok(Math.abs(fwhm / abbe - 1.02899) < 1e-4, `ratio ${fwhm / abbe}`);
});
