import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/mtf",
  title: "Contrast lost to a stage that is 5 µm out of focus",
  scenario:
    "A 0.25 NA inspection objective images a wafer in 550 nm light. The stage is flat to 5 µm over its travel. How much " +
    "contrast does the worst corner lose at half the cutoff frequency?",
  inputs: { na: 0.25, wavelength: 550, n: 1, defocus: 5, nu: 0.5 },
  results: ["cutoff", "inFocusMtf", "otfExact", "strehlExact"],
  steps(c) {
    return [
      `The optics pass nothing finer than f_c = 2NA/λ = ${c.output("cutoff")}. Half of that is ` +
        `${c.value(c.out("cutoff") / 2, "lp/mm")}.`,
      `In focus a perfect lens keeps a contrast of ${c.output("inFocusMtf")} there.`,
      `5 µm of defocus bends the wavefront by ${c.output("w020")} at the edge of the pupil. The contrast falls to ` +
        `${c.output("otfExact")}, a loss of ${c.value((1 - c.out("otfExact") / c.out("inFocusMtf")) * 100, "%")}.`,
      `The Strehl ratio is ${c.output("strehlExact")}, just under the 0.8 that counts as diffraction-limited.`,
    ];
  },
  check(c) {
    const na = c.inputs.na as number;
    const depth = (c.inputs.wavelength as number) / 1000 / (2 * na * na);
    const waves = (0.25 * (c.inputs.defocus as number)) / depth;
    return {
      text:
        `Rayleigh's quarter-wave rule allows ±λ/(2NA²) = ${c.value(depth, "µm")} of defocus. 5 µm is ` +
        `${c.value((c.inputs.defocus as number) / depth, "")} times that, so the wavefront error is ${c.value(waves, "waves")} and the Strehl ratio has to be below 0.8.`,
      pass: Math.abs(waves / c.out("w020") - 1) < 1e-9 && c.out("strehlExact") < 0.8 && c.out("strehlExact") > 0.7,
    };
  },
});
