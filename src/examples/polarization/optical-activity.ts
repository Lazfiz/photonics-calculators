import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/optical-activity",
  title: "How far does a sugar solution turn the light?",
  scenario:
    "A student dissolves 12 g of sugar in water, tops it up to 100 mL, fills a 20 cm tube and puts it into a polarimeter with a sodium lamp. The lab is at 22 °C. " +
    "What angle should the instrument show?",
  inputs: { concentration: 12, pathLength: 2, temperature: 22 },
  results: ["specificT", "observedRotation"],
  steps(c) {
    return [
      `Sugar turns the polarization by an angle that grows with concentration and length. At 22 °C the specific rotation is ${c.output("specificT", 4)}.`,
      `With 0.12 g/mL over 2 dm the plane turns by α = [α]cl = ${c.output("observedRotation")}, clockwise when looking towards the lamp.`,
      `Each degree of difference stands for ${c.value(12 / c.out("observedRotation"), "g", 2)} of sugar per 100 mL. A lower reading means that less sugar went into the solution.`,
      "Two degrees above 20 °C change the result by only a tenth of a percent. The type of lamp matters far more: with green light the angle is clearly larger.",
    ];
  },
  check(c) {
    const angle = (12 / 26) * 34.6;
    return {
      text:
        `The sugar industry's scale is built on a solution of 26.0 g in 100 mL, which turns yellow sodium light by 34.6° in the same tube. For 12 g that makes 12/26 × 34.6° = ${c.value(angle, "°")}.`,
      pass: Math.abs(angle / c.out("observedRotation") - 1) < 0.005,
    };
  },
});
