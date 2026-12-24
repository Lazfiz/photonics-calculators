import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/antiblooming",
  title: "A bright star next to a faint one",
  scenario:
    "A CCD with a full well of 50 000 e⁻ images a star field. In one exposure a bright star puts 600 000 e⁻ more into a pixel than its drain barrier allows. " +
    "Does the charge spill over the faint star next to it?",
  inputs: { wellCapacity: 50000, abThreshold: 0.8, excessCharge: 600000, chargeDumpEfficiency: 0.99 },
  results: ["inWell", "toDrain", "spilled", "bloomingOnset"],
  steps(c) {
    return [
      `The drain opens at 80 % of the full well, ${c.output("linearRange")}. Below that the pixel counts all of its charge.`,
      `Above it the drain takes 99 % of the extra charge, ${c.output("toDrain")}. The rest raises the well to ${c.output("inWell")}, which still fits.`,
      `Nothing spills. Blooming would begin at ${c.output("bloomingOnset")} in one exposure, ${c.value(c.out("bloomingOnset") / 50000, "times", 2)} the full well.`,
      `The price is range: the bright star can no longer be measured, and the top ${c.output("headroom")} of the well are lost for exact work. A real drain opens gradually, so the limit is less sharp than here.`,
    ];
  },
  check(c) {
    const total = c.out("inWell") + c.out("toDrain") + c.out("spilled");
    const pixels = (600000 - c.out("headroom")) / 50000;
    return {
      text:
        `Well, drain and spill add up to ${c.value(total, "e⁻")}, which is the barrier plus the extra charge. ` +
        `Without a drain, ${c.value(600000 - c.out("headroom"), "e⁻")} would leave the pixel and fill about ${c.value(pixels, "neighbours", 2)}.`,
      pass: Math.abs(total - (c.out("linearRange") + 600000)) < 1 && c.out("spilled") === 0 && pixels > 1,
    };
  },
});
