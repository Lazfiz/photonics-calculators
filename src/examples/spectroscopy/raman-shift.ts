import { c as C, h, k_B } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/raman-shift",
  title: "Where the silicon Raman line lands with a 785 nm laser",
  scenario:
    "A Raman spectrometer with a 785 nm laser is checked against a silicon wafer, whose optical phonon sits at " +
    "520.7 cm⁻¹. At which wavelength should the line appear, and how strong is the anti-Stokes line at room temperature? " +
    "The spectrometer reports the line at 818.46 nm.",
  inputs: { laserWavelength: 785, ramanShiftCm: 520.7, temperature: 295, lineWavelength: 818.46, detection: "photon" },
  results: [["stokesWavelength", 5], "antiStokesWavelength", "antiStokesStokesRatio", ["lineShift", 4]],
  steps(c) {
    return [
      `The laser is at ν̃_L = 1/λ = ${c.output("laserWavenumber")}.`,
      `The Stokes line sits 520.7 cm⁻¹ lower, at ${c.output("stokesWavelength", 5)}; the anti-Stokes line the same ` +
        `amount higher, at ${c.output("antiStokesWavelength")}.`,
      `At 295 K few phonons are thermally excited, so the anti-Stokes line has ${c.output("antiStokesStokesRatio")} ` +
        "of the Stokes intensity, counted in photons.",
      `The measured 818.46 nm corresponds to a shift of ${c.output("lineShift", 4)}: the spectrometer's wavelength ` +
        "axis is off by about 0.01 nm.",
    ];
  },
  check(c) {
    const nuL = 1e7 / (c.inputs.laserWavelength as number);
    const dnu = c.inputs.ramanShiftCm as number;
    const stokes = 1e7 / (nuL - dnu);
    const boltz = Math.exp((-h * C * dnu * 100) / (k_B * (c.inputs.temperature as number)));
    const ratio = ((nuL + dnu) / (nuL - dnu)) ** 3 * boltz;
    return {
      text:
        `10⁷/(${c.value(nuL, "", 6)} − 520.7) = ${c.value(stokes, "nm", 5)}. The Boltzmann factor exp(−hcΔν̃/kT) = ` +
        `${c.value(boltz, "", 3)}, times ((ν̃_L + Δν̃)/(ν̃_L − Δν̃))³ for photon counting, is ${c.value(ratio, "", 3)}.`,
      pass: Math.abs(stokes / c.out("stokesWavelength") - 1) < 1e-9 && Math.abs(ratio / c.out("antiStokesStokesRatio") - 1) < 1e-6,
    };
  },
});
