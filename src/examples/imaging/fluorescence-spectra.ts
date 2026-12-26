import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/fluorescence-spectra",
  title: "Are two proteins within 5 nm?",
  scenario:
    "Two proteins in a cell carry the fluorescent labels mTurquoise2 and mVenus. If they touch, the labels sit about 5 nm apart. A 445 nm laser excites the first label. " +
    "Is energy transfer between the labels strong enough to reveal the contact?",
  inputs: { dye1: "mTurquoise2", dye2: "mVenus", laser: 445, filterCenter: 480, filterBW: 40, distance: 5 },
  results: ["forsterRadius", "efficiency", "excitation1", "excitation2", "inFilter1"],
  steps(c) {
    const R0 = c.out("forsterRadius");
    return [
      `The emission of mTurquoise2 overlaps well with the absorption of mVenus. Half the energy is transferred at ${c.output("forsterRadius")}.`,
      `At 5 nm the transfer is ${c.output("efficiency")}. The blue label then shows only ${c.value(100 - c.out("efficiency"), "%")} of its usual light, which is easy to see.`,
      `At 10 nm the transfer would be ${c.value(100 / (1 + (10 / R0) ** 6), "%", 2)}. This steep fall makes the signal a ruler for contact.`,
      `The laser also excites mVenus directly, at ${c.output("excitation2")}. A control with mVenus alone is needed. The numbers assume labels that rotate freely.`,
    ];
  },
  check(c) {
    // Förster radius in nm from κ², n, the donor's quantum yield of 0.93 (FPbase) and J in M⁻¹ cm⁻¹ nm⁴.
    const R0 = 0.0211 * ((0.6667 * 0.93 * c.out("overlap")) / 1.4 ** 4) ** (1 / 6);
    const E = 1 / (1 + (5 / R0) ** 6);
    return {
      text:
        `The usual formula R₀ = 0.0211 (κ² Φ J/n⁴)^(1/6) nm gives ${c.value(R0, "nm")} with the donor's quantum yield of 0.93. ` +
        `1/(1 + (r/R₀)⁶) is then ${c.value(100 * E, "%")}.`,
      pass: Math.abs(R0 / c.out("forsterRadius") - 1) < 0.003 && Math.abs((100 * E) / c.out("efficiency") - 1) < 0.01,
    };
  },
});
