import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/pixel-crosstalk",
  title: "Why an 850 nm image looks soft",
  scenario:
    "A machine vision camera with 5 µm pixels works with 850 nm light so that people do not notice it. Its charge is collected in a 5 µm deep layer. " +
    "The images are less sharp than in green light. Is the sensor the reason?",
  inputs: { pixelPitch: 5, depletionDepth: 5, diffusionLength: 20, wavelength: 850, crosstalkCoeff: 0 },
  results: ["absorptionDepth", "belowDepletion", "diffusionCrosstalk", "mtfNyquist"],
  steps(c) {
    return [
      `At 850 nm silicon absorbs over ${c.output("absorptionDepth")}, much deeper than the 5 µm layer. ${c.output("belowDepletion")} of the light is absorbed below it.`,
      `Charge from down there wanders sideways before it is collected. ${c.output("diffusionCrosstalk")} of the collected charge lands in the two neighbouring columns and ${c.output("beyondNeighbours")} even further out.`,
      `At the finest pattern the pixels can show, ${c.output("nyquist")}, the contrast is ${c.output("mtfNyquist")}. The pixel size alone would leave ${c.value(200 / Math.PI, "%")}.`,
      "A sensor with a deeper collecting layer helps, or a shorter wavelength. Sensors on a thin silicon layer do better than this model, because they have no deep region to collect from.",
    ];
  },
  check(c) {
    const depth = c.out("absorptionDepth"), below = Math.exp(-5 / depth);
    const collected = 100 * (1 - below / (1 + 20 / depth));
    return {
      text:
        `By hand, exp(−5/${c.value(depth, "")}) = ${c.value(100 * below, "%")} pass the collecting layer. Of these, 1/(1 + L/δ) are lost for good, with the diffusion length L and the absorption depth δ. ` +
        `That leaves ${c.value(collected, "%")} collected, against ${c.output("collected")} from the page.`,
      pass: Math.abs(collected / c.out("collected") - 1) < 1e-3 && c.out("mtfNyquist") < 200 / Math.PI,
    };
  },
});
