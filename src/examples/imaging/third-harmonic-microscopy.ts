import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/third-harmonic-microscopy",
  title: "Cell borders without a dye",
  scenario:
    "A microscope shows unstained tissue by third-harmonic light. The laser gives 80 mW at 1250 nm in 100 fs pulses, the objective has NA 0.9. " +
    "Which wavelength must the detector see, and how fine is the image?",
  inputs: { wavelength: 1250, na: 0.9, power: 80, pulseWidth: 100, repRate: 80 },
  results: ["thgWavelength", "pulseEnergy", "peakIntensity", "thgLateral", "thgAxial"],
  steps(c) {
    return [
      `Three photons join into one at ${c.output("thgWavelength")}, violet light that normal detectors and glass still handle.`,
      `Each pulse carries ${c.output("pulseEnergy")} and reaches ${c.output("peakIntensity")} in the focus.`,
      `The signal follows the third power of the intensity. It comes from a spot of ${c.output("thgLateral")}, smaller than the infrared focus of ${c.output("fundamentalLateral")}.`,
      `The third power also makes it fragile: with 10 % less laser power, ${c.value(100 * (1 - 0.9 ** 3), "%", 2)} of the signal is gone. In uniform material there is no signal at all. Only borders light up, such as membranes and fat droplets.`,
    ];
  },
  check(c) {
    const ratio = c.out("fundamentalLateral") / c.out("thgLateral");
    const I = (2 * c.out("peakPower") * 1e3) / (Math.PI * (c.out("w") * 1e-4) ** 2);
    return {
      text:
        `The cube of a Gaussian is narrower by √3. The two widths differ by a factor of ${c.value(ratio, "")}. ` +
        `The peak power of ${c.output("peakPower")} on a spot of radius ${c.output("w")} gives 2P/(πw²) = ${c.value(I / 1e12, "TW/cm²")}.`,
      pass: Math.abs(ratio / Math.sqrt(3) - 1) < 1e-6 && Math.abs(I / 1e12 / c.out("peakIntensity") - 1) < 1e-3,
    };
  },
});
