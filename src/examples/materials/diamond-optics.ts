import { defineExample } from "../types";

export default defineExample({
  href: "/materials/diamond-optics",
  title: "Diamond window for a CO₂ laser",
  scenario:
    "A 1 kW CO₂ laser at 10.6 µm leaves its vacuum chamber through a polished diamond window without a coating. How much power gets through, and what would a coating change?",
  inputs: { wavelength: 10600 },
  results: ["n", "reflectance", "transmission"],
  steps(c) {
    const layer = 10.6 / (4 * Math.sqrt(c.out("n")));
    return [
      `At 10.6 µm the refractive index of diamond is ${c.output("n")}. Each surface then reflects ${c.output("reflectance")}.`,
      `Both surfaces together leave ${c.output("transmission")} transmission. Of 1 kW, ${c.value(1000 - 10 * c.out("transmission"), "W")} go back towards the laser and need a beam dump.`,
      `That is reflection, not absorption, so a coating can remove it. A single quarter-wave layer would need an index of √n = ${c.value(Math.sqrt(c.out("n")), "")} and a thickness of ${c.value(layer, "µm")}.`,
      "Absorption in the diamond comes on top and depends on its grade. It heats the window and has to be taken from the supplier's data.",
    ];
  },
  check(c) {
    // Light bouncing between the two faces, added up pass by pass.
    const R = c.out("reflectance") / 100;
    let T = 0;
    for (let k = 0; k < 20; k++) T += (1 - R) ** 2 * R ** (2 * k);
    return {
      text:
        `The direct beam carries (1 − R)² = ${c.value(100 * (1 - R) ** 2, "%")}. Light that bounces inside the window and still leaves forward brings the sum to ${c.value(100 * T, "%")}.`,
      pass: Math.abs((100 * T) / c.out("transmission") - 1) < 1e-6,
    };
  },
});
