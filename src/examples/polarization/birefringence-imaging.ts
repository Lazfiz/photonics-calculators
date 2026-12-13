import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/birefringence-imaging",
  title: "Measuring 100 nm of retardance with a Sénarmont compensator",
  scenario:
    "A sample with 100 nm of retardance sits between crossed polarizers in green 546 nm light, its slow axis at 45° " +
    "to the polarizer. A quarter-wave plate is added with its axis along the polarizer, and the analyzer is turned " +
    "to find the darkest setting. Where is it?",
  inputs: { polarizer: 0, analyzer: 90, axis: 45, retardance: 100, wavelength: 546, compensator: "qwp" },
  results: ["transmission", ["senarmontAngle", 5], "senarmontRetardance"],
  steps(c) {
    return [
      `Between crossed polarizers the sample transmits ${c.output("transmission")} of the light, ` +
        "sin²(πR/λ). That brightness alone gives the retardance only roughly.",
      "The quarter-wave plate turns the elliptical light from the sample back into linear light, rotated by half " +
        "the sample's phase difference.",
      `So the analyzer is darkest at ${c.output("senarmontAngle", 5)}, and the page reads that back as ` +
        `${c.output("senarmontRetardance")}. A rotating analyzer with 0.1° steps resolves about 0.3 nm, much finer ` +
        "than the brightness method.",
    ];
  },
  check(c) {
    const R = c.inputs.retardance as number;
    const lambda = c.inputs.wavelength as number;
    const angle = 90 + (180 * R) / lambda;
    const t = Math.sin((Math.PI * R) / lambda) ** 2;
    return {
      text:
        `Crossed at 90°, plus Γ/2 = 180° × 100/546 = ${c.value(angle - 90, "°", 4)}, gives ${c.value(angle, "°", 5)}; ` +
        `sin²(π × 100/546) = ${c.value(t, "", 4)}.`,
      pass: Math.abs(angle - c.out("senarmontAngle")) < 1e-6 && Math.abs(t / c.out("transmission") - 1) < 1e-6,
    };
  },
});
