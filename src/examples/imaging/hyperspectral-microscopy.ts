import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/hyperspectral-microscopy",
  title: "Forty colour bands in two seconds",
  scenario:
    "A hyperspectral microscope steps a tunable filter from 500 to 700 nm in 40 bands. Each band is exposed for 50 ms on 1024 × 1024 pixels, " +
    "with 2000 photons per pixel, second and nanometre. Is the signal good enough, and how much data is it?",
  inputs: { startNm: 500, endNm: 700, spectralBands: 40, spatialPixels: 1024, exposureMs: 50, numFrames: 1, spectralFlux: 2000 },
  results: ["bandwidth", "acquisitionTime", "signal", "snrFrame", "cubeSize"],
  steps(c) {
    return [
      `Each band is ${c.output("bandwidth")} wide. All 40 take ${c.output("acquisitionTime")}, not counting the time the filter needs to switch.`,
      `A pixel collects ${c.output("signal")} per band, with a signal-to-noise ratio of ${c.output("snrFrame")}.`,
      `One data cube fills ${c.output("cubeSize")}.`,
      "Twice as many bands would halve the light in each and take twice as long. That is worth it only if the spectra have features finer than 5 nm.",
    ];
  },
  check(c) {
    const electrons = 2000 * 5 * 0.05 * 0.8;
    const size = (1024 * 1024 * 40 * 2) / 2 ** 20;
    return {
      text:
        `2000 × 5 nm × 0.05 s × 80 % = ${c.value(electrons, "e⁻")}. The light alone would allow √${c.value(electrons, "")} = ${c.value(Math.sqrt(electrons), "")}, so the camera adds almost nothing. ` +
        `40 images of 1024² pixels with 2 bytes each make ${c.value(size, "MiB")}.`,
      pass: Math.abs(electrons / c.out("signal") - 1) < 1e-9 && Math.abs(size / c.out("cubeSize") - 1) < 1e-9 && c.out("snrFrame") < Math.sqrt(electrons) && c.out("snrFrame") > 0.98 * Math.sqrt(electrons),
    };
  },
});
