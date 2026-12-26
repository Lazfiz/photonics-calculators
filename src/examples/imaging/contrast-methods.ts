import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/contrast-methods",
  title: "Making the thin edge of a cell visible",
  scenario:
    "The flat edge of a living cell is only 0.2 µm thick, with a refractive index 0.03 above that of the water around it. It absorbs nothing, so in a normal microscope it can't be seen. " +
    "Which shows it better, phase contrast or DIC?",
  inputs: { wavelength: 550, na: 0.75, sampleThickness: 0.2, dnSample: 0.03 },
  results: ["opticalPathDifference", "phi", "phaseContrast", "dicPlus", "resolution"],
  steps(c) {
    return [
      `The light passing the cell lags by only ${c.output("opticalPathDifference")}. That is ${c.output("phi")}, about a hundredth of a wave.`,
      `Phase contrast turns this into a brightness change of ${c.output("phaseContrast")}. The cell appears darker than its surroundings.`,
      `DIC responds to slopes, not to thickness. At the edge it gives ${c.output("dicPlus")} on one side and ${c.output("dicMinus")} on the other, and nothing in the flat middle.`,
      "For this thin object phase contrast is clearly stronger. In practice it surrounds the cell with a bright halo, which this ideal model leaves out. DIC has no halo and shows fine edges better.",
    ];
  },
  check(c) {
    const p = c.out("phi");
    const I = (Math.cos(p) - 1) ** 2 + (0.5 - Math.sin(p)) ** 2;
    return {
      text:
        `The ring passes 25 % of the direct light, half its amplitude, and shifts it by a quarter wave. Adding the light diffracted by the cell gives (0.5 − sin φ)² + (cos φ − 1)² = ${c.value(I, "")}. ` +
        `Against 0.25 for the background that is ${c.value(100 * (I / 0.25 - 1), "%")}.`,
      pass: Math.abs((100 * (I / 0.25 - 1)) / c.out("phaseContrast") - 1) < 1e-6,
    };
  },
});
