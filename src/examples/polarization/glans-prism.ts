import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/glans-prism",
  title: "How well a Glan-Taylor prism has to be aligned at 1064 nm",
  scenario:
    "A calcite Glan-Taylor prism, cut at 38.5°, cleans the polarization of a 1064 nm beam. It works only while one polarization is " +
    "totally reflected at the air gap and the other is not. How far can it be tilted?",
  inputs: { crystal: "calcite", type: "taylor", wavelength: 1064, cutAngleDeg: 38.5 },
  results: ["windowLower", "windowUpper", "halfField", "balancedHypotenuse"],
  steps(c) {
    return [
      `At 1064 nm calcite has nₒ = ${c.output("nOrdinary", 4)} and nₑ = ${c.output("nExtraordinary", 4)}.`,
      `The unwanted o wave is totally reflected beyond asin(1/nₒ) = ${c.output("criticalO")}, the e wave only beyond ` +
        `${c.output("criticalE")}. The cut of 38.5° lies between the two.`,
      `Outside the prism the beam may arrive between ${c.output("windowLower")} and ${c.output("windowUpper")}.`,
      `The window is lopsided, so only ±${c.output("halfField")} is safe in either direction. A cut of ${c.output("balancedHypotenuse")} ` +
        "would centre it.",
    ];
  },
  check(c) {
    const rad = Math.PI / 180;
    const nO = c.out("nOrdinary");
    const inside = Math.asin(1 / nO) / rad - (c.inputs.cutAngleDeg as number);
    const outside = Math.asin(nO * Math.sin(inside * rad)) / rad;
    return {
      text:
        `The o wave meets its critical angle when it is ${c.value(inside, "°")} off the axis inside the crystal. Snell's law turns that into ` +
        `${c.value(outside, "°")} in air, the lower edge above.`,
      pass: Math.abs(outside - c.out("windowLower")) < 0.005,
    };
  },
});
