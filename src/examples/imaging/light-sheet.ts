import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/light-sheet",
  title: "Light sheet for a 100 µm embryo",
  scenario:
    "An embryo 100 µm across is imaged with a 488 nm light sheet and a 0.8 NA water objective. The sheet has to stay thin over the " +
    "whole width. An illumination NA of 0.06 is proposed.",
  inputs: { naIll: 0.06, naDet: 0.8, wavelength: 488, emission: 510, n: 1.33 },
  results: ["thickness", "fieldOfView", "effectiveAxialFwhm", "effectiveAxialFwhmEdge"],
  steps(c) {
    return [
      `The sheet is 2λ/(πNA) = ${c.output("thickness")} thick at its waist.`,
      `It stays within √2 of that over ${c.output("fieldOfView")}, enough for the embryo.`,
      `The objective alone resolves ${c.output("detectionAxialFwhm")} in depth. Together with the sheet it is ${c.output("effectiveAxialFwhm")} in the ` +
        `middle and ${c.output("effectiveAxialFwhmEdge")} at the edges.`,
      "Doubling the NA halves the thickness but leaves a quarter of the field. Here the sheet mostly keeps the light away from the " +
        "rest of the sample.",
    ];
  },
  check(c) {
    const w = (c.out("divergence") / 1000) * c.out("rayleighRange");
    return {
      text:
        `The sheet opens with a half-angle of ${c.output("divergence")}. Over one Rayleigh range, ${c.output("rayleighRange")}, that adds up to ` +
        `${c.value(w, "µm")}, half the thickness at the waist, as for every Gaussian beam.`,
      pass: Math.abs((2 * w) / c.out("thickness") - 1) < 1e-6 && c.out("fieldOfView") > 100,
    };
  },
});
