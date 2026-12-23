import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/speckle-imaging",
  title: "Speckle in a red laser inspection camera",
  scenario:
    "A camera at f/8 and 0.1× inspects a machined surface with 1 µm roughness under a 638 nm laser. The image looks grainy. " +
    "A moving diffuser can average 25 independent patterns during one exposure. Is that enough?",
  inputs: { wavelengthNm: 638, magnification: 0.1, surfaceRoughnessUm: 1, correlationCells: 1000, numAverages: 25 },
  results: ["subjective", "phaseRms", "contrast", "averagedContrast"],
  steps(c) {
    return [
      `The grains on the sensor measure λ(1 + M)N = ${c.output("subjective")}. Camera pixels of a few micrometres resolve them, so they show.`,
      `The surface shifts the phase by ${c.output("phaseRms")} rms, far more than one cycle. The speckle is fully developed, with a contrast of ${c.output("contrast")}.`,
      `Averaging 25 independent patterns divides the contrast by √25, down to ${c.output("averagedContrast")}.`,
      "That still hides faint marks. Because of the square root, a contrast of 5 % would take 400 patterns; an LED avoids the problem at the source.",
    ];
  },
  check(c) {
    const cutoff = 1 / (0.638 * 8 * 1.1);
    const patterns = (c.out("contrast") / 0.05) ** 2;
    return {
      text:
        `The lens passes at most 1/(λN(1 + M)) = ${c.value(cutoff * 1000, "lp/mm")} on the sensor, and one period of that is ${c.value(1 / cutoff, "µm")}: speckle is as fine as the lens allows. ` +
        `Reaching 5 % takes (1/0.05)² = ${c.value(patterns, "patterns")}.`,
      pass: Math.abs(1 / cutoff / c.out("subjective") - 1) < 1e-6 && Math.abs(patterns - 400) < 1 && Math.abs(c.out("averagedContrast") - 0.2) < 1e-3,
    };
  },
});
