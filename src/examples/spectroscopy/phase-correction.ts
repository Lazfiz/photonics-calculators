import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/phase-correction",
  title: "How many points before the centreburst?",
  scenario:
    "An FTIR spectrometer records 4096 points on one side of the centreburst and a few on the other, only to find the phase. " +
    "The planned number is 32. Is that enough for a clean spectrum?",
  inputs: { opdPoints: 4096, doubleSided: 32, method: "mertz" },
  results: ["errorNone", "errorMertz", "errorForman", "phaseError"],
  steps(c) {
    return [
      `Without any correction the spectrum is off by ${c.output("errorNone")}.`,
      `The Mertz method lowers that to ${c.output("errorMertz")}, and Forman's to ${c.output("errorForman")}. Both use the same phase, so they end up close together.`,
      `The phase comes from 32 points on each side and resolves only ${c.output("phaseResolution")}. It misses the true phase by ${c.output("phaseError")}, and that is what remains as an error.`,
      "More points before the centreburst are the remedy. They cost little scan time: 128 are still only 3 % of the long side.",
    ];
  },
  check(c) {
    const dx = 632.8e-7;
    return {
      text:
        `One point per 632.8 nm fringe makes the long side ${c.value(4096 * dx, "cm")} and the resolution ${c.value(1 / (4096 * dx), "cm⁻¹")}. The short piece is ${c.value(64 * dx * 1e4, "µm")} long and resolves ${c.value(1 / (64 * dx), "cm⁻¹")}. ` +
        `A magnitude spectrum needs no phase at all. In this almost noise-free case it is off by only ${c.output("errorMagnitude")}, which points to the phase as the cause.`,
      pass: Math.abs(1 / (4096 * dx) / c.out("resolution") - 1) < 1e-3 && Math.abs(1 / (64 * dx) / c.out("phaseResolution") - 1) < 1e-3 && c.out("errorMagnitude") < c.out("errorMertz") && c.out("errorMertz") < c.out("errorNone"),
    };
  },
});
