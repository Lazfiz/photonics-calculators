import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/cavity-ring-down",
  title: "Measuring mirror loss with a 10 m cavity",
  scenario:
    "Two identical mirrors, each losing 180 parts per million, face each other 10 m apart. The light is switched off " +
    "and the decay is timed. The case is one of the two in Anderson, Frisch and Masser (Appl. Opt. 23, 1238, 1984).",
  inputs: { mirrorReflectivity: 99.982, cavityLength: 1000, baseLoss: 0, sampleAbsorbance: 0, tauNoise: 1.4, repRate: 10 },
  results: ["tau0", "finesse", "modeFwhm", "effectivePath"],
  steps(c) {
    return [
      `One round trip loses ${c.value(c.out("roundTripLoss") * 1e6, "ppm")}, twice the loss of one mirror.`,
      `A round trip is ${c.value((2 * (c.inputs.cavityLength as number)) / 100, "m", 2)} long, so the light decays with τ₀ = 2L/(cΛ) = ${c.output("tau0")}.`,
      `In that time it covers ${c.output("effectivePath")}. This is why a gas between the mirrors shows even very weak absorption.`,
      `The same loss means a finesse of ${c.value(c.out("finesse"), "")} and modes only ${c.output("modeFwhm")} wide, ` +
        `${c.output("modeSpacing")} apart.`,
    ];
  },
  check(c) {
    const width = c.out("modeSpacing") * 1000 / c.out("finesse");
    return {
      text:
        `The paper measured 185 µs with a spread of 1.4 % and derived the 180 ppm from it. The page gives ${c.output("tau0", 4)}. Mode ` +
        `spacing divided by finesse is ${c.value(width, "kHz")}, the mode width above.`,
      pass: Math.abs(c.out("tau0") / 185 - 1) < 0.014 && Math.abs(width / c.out("modeFwhm") - 1) < 1e-3,
    };
  },
});
