import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/structured-illumination",
  title: "Structured illumination with a 1.49 objective",
  scenario:
    "A microscope with a 1.49 oil objective excites a green dye at 488 nm and detects at 525 nm. A stripe pattern is projected onto the sample, with 85 % of the highest line density the objective allows. " +
    "What resolution results, and how many images does it take?",
  inputs: { na: 1.49, wavelength: 488, emission: 525, pattern: 85 },
  results: ["widefieldResolution", "patternPeriod", "simResolution", "improvement", ["rawImages", 1]],
  steps(c) {
    return [
      `Without the pattern the microscope resolves λ/(2NA) = ${c.output("widefieldResolution")}.`,
      `The stripes are ${c.output("patternPeriod")} apart. They mix with fine detail of the sample and shift it into the range the objective can pass.`,
      `Computed back, the image resolves ${c.output("simResolution")}, ${c.value(c.out("improvement"), "times")} finer.`,
      `This takes ${c.value(c.out("rawImages"), "images", 1)}: three positions of the stripes for each of three directions. The sample must not move by more than a few tens of nanometres meanwhile.`,
      "The limit is a factor of about two. The stripes come through the same objective and cannot be much finer than its own resolution.",
    ];
  },
  check(c) {
    const own = (2 * 1.49) / 0.525, stripes = (0.85 * 2 * 1.49) / 0.488;
    return {
      text:
        `The objective passes up to ${c.value(own, "cycles/µm")}, and the stripes add their own ${c.value(stripes, "cycles/µm")}. The sum, ${c.value(own + stripes, "cycles/µm")}, is a period of ${c.value(1000 / (own + stripes), "nm")}.`,
      pass: Math.abs(1000 / (own + stripes) / c.out("simResolution") - 1) < 1e-3 && stripes < own,
    };
  },
});
