import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/dispersion-map",
  title: "Compensating 80 km with the module on the shelf",
  scenario:
    "An 80 km span of standard fibre needs dispersion compensation at 1550 nm. A module with 13 km of compensating fibre is on the shelf. " +
    "How much dispersion is left, in the middle of the band and at 1565 nm?",
  inputs: { lengthSMF: 80, lengthDCF: 13 },
  results: ["netDispersion", "totalDispSMF", "totalDispDCF", "residualSlope"],
  steps(c) {
    const edge = c.out("netDispersion") + 15 * c.out("residualSlope");
    return [
      `The span collects ${c.output("totalDispSMF", 4)}, and the module takes back ${c.value(-c.out("totalDispDCF"), "ps/nm", 4)}.`,
      `At 1550 nm ${c.output("netDispersion")} are left. Exact compensation would take ${c.value(1360 / 100, "km")} of this fibre.`,
      `The two fibres differ in slope, so ${c.output("residualSlope")} remains. At 1565 nm the rest has grown to ${c.value(edge, "ps/nm")}.`,
      "After ten such spans the rest is ten times as large, and the outer channels drift apart. A module with a steeper slope, or a separate correction per channel, prevents that.",
    ];
  },
  check(c) {
    const at = (dl: number) => 80 * (17 + 0.056 * dl) + 13 * (-100 - 0.2 * dl);
    return {
      text:
        `At 1560 nm the fibres have 17.56 and −102 ps/(nm·km). 80 × 17.56 − 13 × 102 = ${c.value(at(10), "ps/nm")}, against ${c.value(at(0), "ps/nm")} at 1550 nm: ` +
        `${c.value((at(10) - at(0)) / 10, "ps/nm")} more per nanometre.`,
      pass: Math.abs(at(0) - c.out("netDispersion")) < 1e-6 && Math.abs((at(10) - at(0)) / 10 - c.out("residualSlope")) < 1e-6,
    };
  },
});
