import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/two-photon-microscopy",
  title: "GCaMP imaging 300 µm deep in mouse cortex at 920 nm",
  scenario:
    "A two-photon microscope images GCaMP-labelled neurons in mouse cortex through a 1.05 NA water-immersion objective. " +
    "The 920 nm laser gives 120 fs pulses at 80 MHz, and 40 mW reaches the brain surface. The cells lie 300 µm deep, and " +
    "the scattering length of cortex at 920 nm is taken as 200 µm (µ = 50 cm⁻¹).",
  inputs: {
    wavelength: 920, na: 1.05, pulseWidth: 120, repRate: 80, avgPower: 40, refractiveIndex: 1.33, scatteringCoeff: 50,
    exposureDepth: 300,
  },
  results: ["lateral", "axial", "ballisticPower", "relativeSignal"],
  steps(c) {
    return [
      "Two-photon excitation goes as the square of the intensity, so the excited spot is the squared focus. Above NA 0.7 " +
        `the Zipfel fit gives a lateral FWHM of ${c.output("lateral")} and an axial FWHM of ${c.output("axial")}.`,
      `Each pulse carries ${c.input("avgPower")} / ${c.input("repRate")} = ${c.output("pulseEnergy")}. Over a Gaussian ` +
        `${c.input("pulseWidth")} pulse that is a peak power of ${c.output("peakPower")}.`,
      "Only unscattered light reaches the focus: P(z) = P₀ exp(−µz), so " +
        `${c.output("ballisticPower")} of the ${c.input("avgPower")} arrives at ${c.input("exposureDepth")}.`,
      `The signal goes as the square, exp(−2µz) = ${c.output("relativeSignal")} of its value at the surface. To get the ` +
        `surface signal back, the power at the surface has to rise by exp(µz) = ` +
        `${c.value((c.inputs.avgPower as number) / c.out("ballisticPower"), "", 3)} times.`,
    ];
  },
  check(c) {
    const p0 = c.inputs.avgPower as number;
    const ls = c.out("scatteringLength");
    const z = c.inputs.exposureDepth as number;
    const fraction = c.out("ballisticPower") / p0;
    return {
      text:
        `The depth is ${c.value(z / ls, "", 3)} scattering lengths (${c.output("scatteringLength")}), and ` +
        `exp(−${c.value(z / ls, "", 3)}) = ${c.value(fraction, "", 3)} is the ballistic fraction. Its square, ` +
        `${c.value(fraction ** 2, "", 3)}, is the relative signal.`,
      pass: Math.abs(fraction / Math.exp(-z / ls) - 1) < 1e-9 && Math.abs(c.out("relativeSignal") / fraction ** 2 - 1) < 1e-9,
    };
  },
});
