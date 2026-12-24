import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/grating-efficiency",
  title: "Using a 2.5 µm grating at 2.0 µm",
  scenario:
    "An infrared monochromator holds a grating with 75 lines per millimetre, blazed at 5.4° for 2.5 µm. A CO₂ measurement now needs 2.0 µm. " +
    "Does the grating have to be replaced?",
  inputs: { groovesPerMm: 75, blazeAngle: 5.4, wavelength: 2000, order: 1 },
  results: ["efficiency", "blazeWavelength", "littrowAngle"],
  steps(c) {
    return [
      `The grooves are tilted for ${c.output("blazeWavelength")}. There the facets act as small mirrors that send the light straight into the first order.`,
      `At 2.0 µm the first order returns at ${c.output("littrowAngle")}, ${c.value(5.4 - c.out("littrowAngle"), "°", 2)} away from the mirror direction.`,
      `The efficiency is still ${c.output("efficiency")}. The grating can stay.`,
      "Most of the rest goes into neighbouring orders. They must not reach the detector as stray light. The loss of the metal coating comes on top.",
    ];
  },
  check(c) {
    // One facet of width d·cos φ, lit and seen at the Littrow angle: the mean of its phase factors, in 2000 strips.
    const d = 1e6 / 75, phi = (5.4 * Math.PI) / 180, theta = Math.asin(2000 / (2 * d));
    let re = 0, im = 0;
    for (let i = 0; i < 2000; i++) {
      const p = ((2 * Math.PI) / 2000) * 2 * Math.sin(theta - phi) * d * Math.cos(phi) * ((i + 0.5) / 2000);
      re += Math.cos(p) / 2000; im += Math.sin(p) / 2000;
    }
    const facet = 100 * (re * re + im * im);
    return {
      text:
        `Adding up the light from 2000 strips of one groove facet gives ${c.value(facet, "%")} of the mirror-like maximum. ` +
        `The page is a little higher, because it shares the incoming power among the orders that exist. The angle follows from sin θ = 2000 nm/(2 × 13 333 nm) = ${c.value(2000 / (2 * d), "")}.`,
      pass: facet < c.out("efficiency") && facet > 0.9 * c.out("efficiency") && Math.abs((theta * 180) / Math.PI / c.out("littrowAngle") - 1) < 1e-6,
    };
  },
});
