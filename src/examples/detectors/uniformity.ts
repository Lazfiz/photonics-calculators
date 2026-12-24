import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/uniformity",
  title: "Does a flat-field correction pay off?",
  scenario:
    "A camera measures how evenly a lamp lights a screen. The pixels collect 20 000 e⁻ each, and their sensitivity differs by 1 % rms. " +
    "The question is how much a flat-field correction improves a single image.",
  inputs: { meanSignal: 20000, darkSignal: 5, prnuPercent: 1, dsnu: 1, readNoise: 2 },
  results: ["spatialNoise", "temporalNoise", "snr", "snrFlatField"],
  steps(c) {
    return [
      `A spread of 1 % on 20 000 e⁻ is ${c.output("spatialNoise")} from pixel to pixel. It is the same pattern in every image.`,
      `The random noise is smaller, ${c.output("temporalNoise")}. Nearly all of it is the shot noise of the light.`,
      `Uncorrected, the signal-to-noise ratio is ${c.output("snr")}. After the correction it is ${c.output("snrFlatField")}.`,
      `The pattern dominates from ${c.output("prnuCrossover")} upwards. In darker images the correction brings little. Averaging more images never removes the pattern.`,
    ];
  },
  check(c) {
    const shot = Math.sqrt(20000);
    return {
      text:
        `The shot noise is √20 000 = ${c.value(shot, "e⁻")}, so no camera can exceed ${c.value(20000 / shot, "", 4)} at this signal. The corrected image reaches ${c.output("snrFlatField", 4)}. ` +
        `Fixed pattern and random noise add in squares to ${c.value(Math.hypot(c.out("spatialNoise"), c.out("temporalNoise")), "e⁻")}.`,
      pass: c.out("snrFlatField") <= 20000 / shot && c.out("snrFlatField") > 0.99 * (20000 / shot) && Math.abs(Math.hypot(c.out("spatialNoise"), c.out("temporalNoise")) / c.out("totalNoise") - 1) < 1e-9,
    };
  },
});
