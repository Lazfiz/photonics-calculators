import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/classification",
  title: "Class of a 4 mW red line laser for a construction level",
  scenario:
    "A construction level uses a 650 nm laser diode module rated at 4 mW, with a 3 mm beam and 1 mrad divergence. It " +
    "is used outdoors, where someone may look at the beam through binoculars, so IEC 60825-1's Condition 1 applies.",
  inputs: { power: 4, wavelength: 650, beamDia: 3, divergence: 1, telescopes: 1 },
  results: [["classRank", 1], "class1Max", "class3RMax"],
  steps(c) {
    return [
      `For a visible beam Class 1 is set by the 100 s time base: this beam stays in Class 1 up to ${c.output("class1Max")}, ` +
        `about a tenth of what the module emits.`,
      "Class 2 relies on the blink reflex and allows 1 mW for a small visible source. Class 3R allows five times the " +
        `Class 2 limit: ${c.output("class3RMax")}.`,
      `${c.input("power")} is above Class 2 and within Class 3R, so the class rank is ${c.output("classRank", 1)}: Class 3R. ` +
        "The 3 mm beam already fits inside the 7 mm pupil, so binoculars collect no more of it and the class is the same " +
        "with or without Condition 1.",
    ];
  },
  check(c) {
    const class2 = c.out("class3RMax") / 5;
    const p = c.inputs.power as number;
    return {
      text:
        `One fifth of the Class 3R limit gives back the Class 2 limit, ${c.value(class2, "mW", 2)}. ${c.input("power")} lies ` +
        `between that and ${c.output("class3RMax")}, which is Class 3R (rank 5), as the page reports.`,
      pass: c.out("classRank") === 5 && p > class2 && p <= c.out("class3RMax") && Math.abs(class2 - 1) < 1e-3,
    };
  },
});
