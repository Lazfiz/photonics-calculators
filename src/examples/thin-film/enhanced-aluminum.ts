import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/enhanced-aluminum",
  title: "Two layer pairs on an aluminium mirror for 550 nm",
  scenario:
    "A periscope folds a 550 nm beam with four aluminium mirrors. Bare aluminium loses too much light, so two pairs of SiO₂ " +
    "(n = 1.46) and TiO₂ (n = 2.35) are added on top of each.",
  inputs: { designWl: 550, pairs: 2, nL: 1.46, nH: 2.35, alThick: 80 },
  results: ["R0", "bareR0", "meanVis", "bareMeanVis", "minVis"],
  steps(c) {
    const four = (r: number) => 100 * (r / 100) ** 4;
    return [
      `Bare aluminium reflects ${c.output("bareR0")} at 550 nm. Four mirrors keep ${c.value(four(c.out("bareR0")), "%")}.`,
      `With two pairs each mirror reflects ${c.output("R0")}, and four keep ${c.value(four(c.out("R0")), "%")}.`,
      `Averaged over 400 to 700 nm the gain is smaller, ${c.output("meanVis")} against ${c.output("bareMeanVis")}, and at the worst wavelength ` +
        `the coated mirror drops to ${c.output("minVis")}.`,
      "The coating suits a band around 550 nm. For white light a single pair is the better compromise.",
    ];
  },
  check(c) {
    const factor = ((c.inputs.nL as number) / (c.inputs.nH as number)) ** 4;
    const estimate = 100 - (100 - c.out("bareR0")) * factor;
    return {
      text:
        `Each pair should cut the loss by (n_L/n_H)². Two pairs leave ${c.value(factor, "")} of the ${c.value(100 - c.out("bareR0"), "%")} lost by bare ` +
        `aluminium, or R = ${c.value(estimate, "%")}. The page gives ${c.output("R0")}.`,
      pass: Math.abs((100 - estimate) / (100 - c.out("R0")) - 1) < 0.1,
    };
  },
});
