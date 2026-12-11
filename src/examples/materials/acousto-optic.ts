import { defineExample } from "../types";

export default defineExample({
  href: "/materials/acousto-optic",
  title: "A 110 MHz TeO₂ modulator switching a 532 nm beam",
  scenario:
    "An acousto-optic modulator switches a 532 nm beam on and off. It is TeO₂ with a longitudinal wave along [001], " +
    "110 MHz, a 20 mm interaction length and a 1 mm transducer. The beam is 1 mm wide, and the RF driver gives 0.2 W.",
  inputs: {
    material: "teo2-long", wavelength: 532, frequency: 110, power: 0.2, bandwidth: 20, length: 20, height: 1, beam: 1,
  },
  results: ["braggAngleOutside", "deflection", ["efficiency", 4], "accessTime"],
  steps(c) {
    return [
      `The Bragg angle outside the crystal is λf/(2v) = ${c.output("braggAngleOutside")}, so the first order leaves ` +
        `${c.output("deflection")} from the zero order.`,
      `The Klein–Cook parameter is ${c.output("kleinCookQ")}, well above 10: the modulator works in the Bragg regime, ` +
        "with a single first order.",
      `Full diffraction needs ${c.output("powerFor100")} of acoustic power. At ${c.input("power")} the first order takes ` +
        `${c.output("efficiency", 4)}.`,
      `Sound crosses the ${c.input("beam")} beam in ${c.output("accessTime")}, which sets the rise time. A smaller ` +
        "focus switches faster.",
    ];
  },
  check(c) {
    const theta = ((c.inputs.frequency as number) * c.out("scanRange")) / (2 * (c.inputs.bandwidth as number));
    const eta = 100 * Math.sin((Math.PI / 2) * Math.sqrt((c.inputs.power as number) / c.out("powerFor100"))) ** 2;
    return {
      text:
        `The scan range λΔf/v gives, to within the small-angle error, the same Bragg angle: f Δθ/(2Δf) = ${c.value(theta, "mrad")} = ` +
        `${c.value((theta * 180) / Math.PI / 1000, "°")}. And sin²(π/2 × √(${c.input("power")}/${c.output("powerFor100")})) = ` +
        `${c.value(eta, "%", 4)}.`,
      pass: Math.abs(((theta * 180) / Math.PI / 1000) / c.out("braggAngleOutside") - 1) < 1e-4 &&
        Math.abs(eta / c.out("efficiency") - 1) < 1e-9,
    };
  },
});
