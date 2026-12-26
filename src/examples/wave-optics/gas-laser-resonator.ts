import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/gas-laser-resonator",
  title: "Choosing the output mirror of a small HeNe laser",
  scenario:
    "A 633 nm HeNe tube is 300 mm long with a 2 mm bore. The rear mirror has a radius of 600 mm, the output mirror is flat and reflects 99 %. " +
    "Is that a good choice for the output mirror?",
  inputs: { tubeDiameter: 2, tubeLength: 300, wavelength: 632.8, R1: 600, R2: 0, R_oc: 0.99, loss: 0.3 },
  results: ["g1g2", "waist", "thresholdGain", "outputPower", "optimumReflectance", "optimumOutputPower"],
  steps(c) {
    return [
      `The resonator is stable, with g₁g₂ = ${c.output("g1g2")}. The beam waist lies on the flat output mirror and has a radius of ${c.output("waist")}.`,
      `The laser needs a gain of ${c.output("thresholdGain")} to start. The gas offers 0.15 1/m, ${c.value(0.15 / c.out("thresholdGain"), "times", 2)} as much.`,
      `With 99 % the output is ${c.output("outputPower")}. The best mirror would reflect ${c.value(100 * c.out("optimumReflectance"), "%")} and give ${c.output("optimumOutputPower")}.`,
      `The improvement of ${c.value(100 * (c.out("optimumOutputPower") / c.out("outputPower") - 1), "%", 2)} is small. The mirror with 99 % can stay, and its lower losses leave more margin when the tube ages.`,
    ];
  },
  check(c) {
    const w0 = Math.sqrt((632.8e-9 / Math.PI) * Math.sqrt(0.3 * (0.6 - 0.3)));
    return {
      text:
        `For a flat and a curved mirror the waist follows from w₀² = (λ/π)√(L(R − L)), which gives ${c.value(w0 * 1e6, "µm")}. ` +
        `The bore radius of 1 mm is ${c.value(1e-3 / w0, "times", 2)} as large, so the tube clips almost nothing.`,
      pass: Math.abs((w0 * 1e6) / c.out("waist") - 1) < 1e-6 && c.out("powerOutsideBore") < 0.01,
    };
  },
});
