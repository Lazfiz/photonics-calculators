import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/bragg-reflector",
  title: "A 10-pair TiO₂/SiO₂ mirror for 1064 nm",
  scenario:
    "A laser mirror for 1064 nm is made of 10 pairs of quarter-wave TiO₂ (n = 2.35) and SiO₂ (n = 1.45) layers on " +
    "BK7 (n = 1.52), used in air. How much does it reflect, and over what band?",
  inputs: { nInc: 1, nH: 2.35, nL: 1.45, nSub: 1.52, designWavelength: 1064, pairs: 10 },
  results: [["peakReflectance", 5], "bandShort", "bandLong", "period"],
  steps(c) {
    return [
      `Each pair is a quarter wave of each material: d_H + d_L = ${c.output("period")}.`,
      `Ten pairs reflect ${c.output("peakReflectance", 5)} at 1064 nm. Every extra pair cuts the transmission by about ` +
        `(n_H/n_L)² = ${c.value((2.35 / 1.45) ** 2, "", 3)} times.`,
      `The stop band runs from ${c.output("bandShort")} to ${c.output("bandLong")}, a gap of ${c.output("gapMidgap")} ` +
        "of the centre frequency, set by the index contrast alone.",
    ];
  },
  check(c) {
    const Y = ((c.inputs.nH as number) / (c.inputs.nL as number)) ** (2 * (c.inputs.pairs as number)) * (c.inputs.nSub as number);
    const R = 100 * ((1 - Y) / (1 + Y)) ** 2;
    return {
      text:
        `The stack's admittance is Y = (n_H/n_L)^(2N) n_sub = ${c.value(Y, "", 4)}, so R = ((1 − Y)/(1 + Y))² = ` +
        `${c.value(R, "%", 5)}.`,
      pass: Math.abs(R / c.out("peakReflectance") - 1) < 1e-9,
    };
  },
});
