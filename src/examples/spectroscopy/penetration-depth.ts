import { siliconAbsorption } from "../../physics/materials/silicon-absorption";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/penetration-depth",
  title: "How deep a 532 nm Raman laser looks into silicon",
  scenario:
    "Raman spectra of a silicon wafer are taken with a 532 nm laser at normal incidence. Silicon has an index of 4.143 and an extinction coefficient of 0.0325 there (Green, Sol. Energy Mater. Sol. Cells 92, 1305, 2008). " +
    "Which depth does the spectrum describe?",
  inputs: { wavelengthNm: 532, refractiveIndexN: 4.143, extinctionCoeffK: 0.0325 },
  results: ["alpha", "depth"],
  steps(c) {
    return [
      `The extinction coefficient corresponds to an absorption of 4πk/λ = ${c.output("alpha", 3)}.`,
      `The light falls to 1/e after ${c.output("depth")}.`,
      `The Raman light has to come back out and is absorbed on the way too. Half of the signal therefore comes from the top ${c.value((c.out("depth") * 1000 * Math.LN2) / 2, "nm")}.`,
      "For a thinner layer a shorter wavelength is used: at 405 nm silicon absorbs about ten times as strongly. An infrared laser looks through many micrometres.",
    ];
  },
  check(c) {
    const below = siliconAbsorption(530e-9) / 100, above = siliconAbsorption(540e-9) / 100;
    const depth = 1e4 / ((4 * below + above) / 5);
    const ratio = siliconAbsorption(405e-9) / siliconAbsorption(532e-9);
    return {
      text:
        `Green's table gives ${c.value(below, "cm⁻¹")} at 530 nm and ${c.value(above, "cm⁻¹")} at 540 nm. A fifth of the way between them is a depth of ${c.value(depth, "µm")}. ` +
        `At 405 nm the absorption is ${c.value(ratio, "")} times as strong.`,
      pass: c.out("alpha") < below && c.out("alpha") > above && Math.abs(depth / c.out("depth") - 1) < 0.01 && ratio > 7 && ratio < 15,
    };
  },
});
