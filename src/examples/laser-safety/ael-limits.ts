import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/ael-limits",
  title: "Class limits for a 650 nm continuous laser module",
  scenario:
    "A 650 nm continuous laser module is to be classified under IEC 60825-1. The beam is small, so the apparent source " +
    "is a point (α = 1.5 mrad). Which power limits apply for Class 1, 2, 3R and 3B?",
  inputs: { wavelength: 650, emissionDuration: 100, alpha: 1.5, longTerm: 0 },
  results: ["cw1", "cw2", "cw3R", "cw3B"],
  steps(c) {
    return [
      `Class 1 assumes viewing for the full 100 s time base. At 650 nm that allows ${c.output("cw1")} through a ` +
        `${c.output("stop1")} stop.`,
      `Class 2 relies on the aversion response ending exposure within 0.25 s, so visible light gets ${c.output("cw2")}.`,
      `Class 3R allows five times the Class 2 limit, ${c.output("cw3R")}, and Class 3B goes up to ${c.output("cw3B")}.`,
      "A module that emits 0.9 mW through the 7 mm stop is therefore Class 2: above Class 1, below the 1 mW limit.",
    ];
  },
  check(c) {
    return {
      text:
        `Class 2 and Class 3B carry the familiar visible CW limits, ${c.output("cw2")} and ${c.output("cw3B")}, and ` +
        `5 × ${c.output("cw2")} = ${c.value(5 * c.out("cw2"), "mW")} is the 3R limit. The 0.9 mW module sits between ` +
        `${c.output("cw1")} and ${c.output("cw2")}.`,
      pass: Math.abs(c.out("cw2") - 1) < 1e-9 && Math.abs(c.out("cw3B") - 500) < 1e-9 &&
        Math.abs((5 * c.out("cw2")) / c.out("cw3R") - 1) < 1e-9 && c.out("cw1") < 0.9 && c.out("cw2") > 0.9,
    };
  },
});
