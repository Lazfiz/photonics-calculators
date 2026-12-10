import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/ccd-vs-cmos",
  title: "Camera choice for 20 photons per pixel",
  scenario:
    "A single-molecule fluorescence setup collects about 20 photons per pixel in a 50 ms frame. The lab is choosing between " +
    "a scientific CCD, an sCMOS and an EMCCD at gain 300, and wants to know which gives the cleanest image at that level.",
  inputs: { photons: 20, exposureTime: 0.05, emGain: 300 },
  results: ["snrScmos", "snrCcd", "snrEmccd", "snrPhone"],
  steps(c) {
    return [
      "Each camera turns photons into electrons at its quantum efficiency. Their own shot noise is the square root of " +
        "that count, and dark current and read noise add to it: SNR = S / √(S + D·t + σ_read²).",
      `The sCMOS, with 1.5 e⁻ read noise, reaches SNR ${c.output("snrScmos")}. The CCD's 3 e⁻ read noise costs it more ` +
        `at this level: ${c.output("snrCcd")}.`,
      `The EMCCD's gain makes its read noise negligible (${c.output("emccdFloor")} referred to the input), but the ` +
        `multiplication doubles the shot-noise variance (excess noise factor F² ≈ 2). That leaves it at ${c.output("snrEmccd")}.`,
    ];
  },
  check(c) {
    const ideal = Math.sqrt(c.inputs.photons as number);
    const all = ["snrScmos", "snrCcd", "snrEmccd", "snrPhone"].map((k) => c.out(k));
    return {
      text:
        `A perfect detector would reach √N = ${c.value(ideal, "")} on ${c.input("photons")} photons; every camera here ` +
        `stays below it. The sCMOS comes closest: at 20 photons per pixel the EMCCD's excess noise costs more than its ` +
        "lack of read noise saves.",
      pass: all.every((x) => x < ideal) && c.out("snrScmos") === Math.max(...all),
    };
  },
});
