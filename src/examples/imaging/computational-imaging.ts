import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/computational-imaging",
  title: "One image or 49 with the same light?",
  scenario:
    "Fourier ptychography builds a sharp image from 49 exposures under different LED angles, with an objective of NA 0.1. The sample tolerates only a fixed dose: " +
    "2000 e⁻ per pixel in total. What does splitting the light cost?",
  inputs: { na: 0.1, naIll: 0.4, wavelength: 550, dose: "totalDose", numViews: 49, photonCount: 2000, bgNoise: 50, readNoise: 1.6 },
  results: ["singleViewSnr", "fusedSnr", "syntheticNa", "periodSynthetic", "spaceBandwidthGain"],
  steps(c) {
    const single = 2000 / Math.sqrt(2050 + 1.6 ** 2);
    return [
      `Each exposure gets only ${c.value(2000 / 49, "e⁻")} and has a signal-to-noise ratio of ${c.output("singleViewSnr")}.`,
      `Together the 49 reach ${c.output("fusedSnr")}. One exposure with all the light would give ${c.value(single, "")}. The split costs ${c.value(100 * (1 - c.out("fusedSnr") / single), "%", 2)}, because the camera adds its read noise 49 times.`,
      `In return the NA grows from 0.1 to ${c.output("syntheticNa")}. The finest period falls from ${c.output("periodCoherent")} to ${c.output("periodSynthetic")}, over the wide field of the small objective.`,
      `That is ${c.value(c.out("spaceBandwidthGain"), "times")} the information of one image. With a noisier camera the price in signal would rise quickly.`,
    ];
  },
  check(c) {
    const noise = Math.sqrt(2000 + 50 + 49 * 1.6 ** 2);
    return {
      text:
        `Signal and background scatter by √2050 = ${c.value(Math.sqrt(2050), "e⁻")}. The 49 readouts add √49 × 1.6 = ${c.value(7 * 1.6, "e⁻")}. ` +
        `Together that is ${c.value(noise, "e⁻")}, and 2000 divided by it is ${c.value(2000 / noise, "")}.`,
      pass: Math.abs(2000 / noise / c.out("fusedSnr") - 1) < 1e-6,
    };
  },
});
