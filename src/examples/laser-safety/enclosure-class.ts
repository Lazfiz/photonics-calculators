import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/enclosure-class",
  title: "Does an OD 4 window make a 20 W enclosure Class 1?",
  scenario:
    "A 20 W continuous beam at 1070 nm, 3 mm wide, runs inside a closed box with a 10 mm viewing window. If the beam were to hit the window, a filter with " +
    "an optical density of 4 would cover it. The product is meant to be Class 1.",
  inputs: { laserPower: 20000, wavelength: 1070, beamDia: 3, divergence: 1, apertureSize: 10, windowOD: 4 },
  results: ["accessible", "class1Limit", "odClass1"],
  steps(c) {
    return [
      `The window passes one part in 10⁴ of the beam, ${c.output("accessible")}.`,
      `The Class 1 limit for this beam is ${c.output("class1Limit")}, so the window is just too weak and the product falls into Class 3R.`,
      `The window needs an optical density of ${c.output("odClass1", 4)} at 1070 nm. In practice that means OD 5, which leaves ${c.value(20000 * 1e-5, "mW", 1)}.`,
      "The result covers the emission through this one opening with the filter intact. The standard also asks for single faults, gaps, other wavelengths such as the pump, and " +
        "whether the filter survives 20 W; only the full assessment gives the class.",
    ];
  },
  check(c) {
    // ICNIRP 2013 for long exposures at 1070 nm: 10 W/m² × C_A, C_A = 5, averaged over a 7 mm pupil.
    const limit = 10 * 5 * Math.PI * 0.0035 ** 2 * 1e3;
    return {
      text:
        `The long-term eye limit at 1070 nm is 50 W/m². Over a 7 mm pupil that is ${c.value(limit, "mW")}, and 20 W divided by it is ` +
        `${c.value(20000 / limit, "")}, just over 10⁴.`,
      pass: Math.abs(limit / c.out("class1Limit") - 1) < 1e-3 && c.out("accessible") > limit && 0.2 < limit && c.out("classRank") === 5,
    };
  },
});
