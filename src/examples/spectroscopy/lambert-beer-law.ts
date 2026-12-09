import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/lambert-beer-law",
  title: "Fluorescein solution before a quantum-yield measurement",
  scenario:
    "A 1 µM solution of fluorescein in 0.1 M NaOH sits in a 1 cm cuvette. At 490 nm fluorescein's molar absorption " +
    "coefficient is about 76 900 L·mol⁻¹·cm⁻¹. Relative quantum-yield measurements need absorbances below 0.1.",
  inputs: { solve: "A", concentration: 1e-6, pathLength: 1, extinctionCoeff: 76900, molarMass: 332.31 },
  results: ["absorbance", "transmittance", "massConcentration"],
  steps(c) {
    return [
      `Absorbance A = ε c l = ${c.input("extinctionCoeff")} × ${c.input("concentration")} × ${c.input("pathLength")} = ` +
        `${c.output("absorbance")}.`,
      `The cuvette transmits T = 10⁻ᴬ = ${c.output("transmittance")} of the light.`,
      `With M = ${c.input("molarMass")} that is ρ = c M = ${c.output("massConcentration")} of dye.`,
    ];
  },
  check(c) {
    return {
      text:
        `A = ${c.output("absorbance")} is below the 0.1 that relative quantum-yield methods allow, so inner-filter ` +
        "effects stay at the percent level, and above about 0.01, so a spectrophotometer still measures it well.",
      pass: c.out("absorbance") < 0.1 && c.out("absorbance") > 0.01,
    };
  },
});
