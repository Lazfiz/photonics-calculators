import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/birefringent-polarizer",
  title: "Two detectors behind a Wollaston prism",
  scenario:
    "A calcite Wollaston prism with a 15° wedge splits a 633 nm beam into its two polarizations. Each goes to its own detector, and the detectors stand 20 mm apart. " +
    "How far behind the prism do they have to be?",
  inputs: { crystal: "calcite", type: "wollaston", wavelength: 633, prismAngleDeg: 15 },
  results: ["nOrdinary", "nExtraordinary", "sExit", "pExit", "separation"],
  steps(c) {
    const s = c.out("separation");
    return [
      `Calcite has an index of ${c.output("nOrdinary", 4)} for one polarization and ${c.output("nExtraordinary", 4)} for the other. At the slanted joint the two beams are bent in opposite directions.`,
      `They leave the prism at ${c.output("sExit")} and ${c.output("pExit")}, ${c.output("separation")} apart.`,
      `The beams are 20 mm apart after ${c.value(20 / (2 * Math.tan((s * Math.PI) / 360)), "mm")}. A larger wedge angle shortens this.`,
      "The angles hold for a beam that meets the prism squarely. Both change slightly with wavelength.",
    ];
  },
  check(c) {
    const angle = (2 * (c.out("nOrdinary") - c.out("nExtraordinary")) * Math.tan((15 * Math.PI) / 180) * 180) / Math.PI;
    return {
      text: `For small angles the separation is 2Δn tan α = 2 × ${c.value(c.out("nOrdinary") - c.out("nExtraordinary"), "")} × tan 15° = ${c.value(angle, "°")}.`,
      pass: Math.abs(angle / c.out("separation") - 1) < 0.005,
    };
  },
});
