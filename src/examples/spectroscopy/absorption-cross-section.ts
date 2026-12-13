import { N_A } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/absorption-cross-section",
  title: "Cross-section of rhodamine 6G from its molar absorption coefficient",
  scenario:
    "Rhodamine 6G absorbs at 530 nm with a molar absorption coefficient of 116 000 L·mol⁻¹·cm⁻¹. A laser model needs " +
    "the absorption cross-section per molecule, and the absorbance of a 1 µM solution in a 1 cm cuvette.",
  inputs: { from: "eps", extinctionCoeff: 116000, concentration: 0.000001 },
  results: ["crossSection", "numberDensity", "absorbance1cm"],
  steps(c) {
    return [
      "Absorbance uses base 10 and moles; a cross-section uses base e and single molecules.",
      `So σ = ln 10 · ε/N_A, converted from litres to cm³: ${c.output("crossSection")}.`,
      `A 1 µM solution holds ${c.output("numberDensity")}, and its absorbance over 1 cm is εcl = ` +
        `${c.output("absorbance1cm")}: about 23 % of the light is absorbed.`,
    ];
  },
  check(c) {
    const sigma = (Math.LN10 * (c.inputs.extinctionCoeff as number) * 1000) / N_A;
    const n = (c.inputs.concentration as number) * N_A / 1000;
    return {
      text:
        `2.303 × 116 000 × 1000 cm³/L / N_A = ${c.value(sigma, "cm²")}, and σ n × 1 cm/ln 10 = ` +
        `${c.value((sigma * n) / Math.LN10, "", 3)}, the same absorbance.`,
      pass: Math.abs(sigma / c.out("crossSection") - 1) < 1e-9 && Math.abs((sigma * n) / Math.LN10 / c.out("absorbance1cm") - 1) < 1e-9,
    };
  },
});
