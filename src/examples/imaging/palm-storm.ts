import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/palm-storm",
  title: "What limits a single-molecule image, photons or labels",
  scenario:
    "Dye molecules that blink at 647 nm are located one by one with a 1.49 NA objective. Each blink gives 3000 photons over a " +
    "background of 20 per pixel, with 108 nm pixels. There are 5000 labels per µm². Would a brighter dye sharpen the image?",
  inputs: {
    estimator: "ls", camera: "scmos", wavelength: 647, na: 1.49, photons: 3000, background: 20, pixelSize: 108, dim: 2, density: 5000,
    numFrames: 30000, fps: 50,
  },
  results: ["sigmaLoc", "localizationFwhm", "nyquist", "effective"],
  steps(c) {
    return [
      `One molecule makes a spot with σ = ${c.output("psfSigma")}. Its centre is found to ${c.output("sigmaLoc")}, or ${c.output("localizationFwhm")} at half maximum.`,
      `The labels are ${c.output("labelSpacing")} apart on average. Two per detail are needed, so nothing finer than ${c.output("nyquist")} is shown.`,
      `Both together give ${c.output("effective")}. The labels set the limit, and a brighter dye would hardly change it.`,
      `Denser labelling would. The 30 000 frames take ${c.value(c.out("acquisitionTime") / 60, "min", 2)}, long enough for drift to matter.`,
    ];
  },
  check(c) {
    const s = c.out("psfSigma"), a = 108, N = 3000, b2 = 20;
    const thompson = Math.sqrt((s * s + (a * a) / 12) / N + (8 * Math.PI * s ** 4 * b2) / (a * a * N * N));
    const ratio = c.out("sigmaLoc") / thompson;
    return {
      text:
        `The older formula of Thompson et al. (2002) gives ${c.value(thompson, "nm")}. A least-squares fit does worse than that by up to ` +
        `√(16/9), a third (Mortensen et al., 2010); the page is ${c.value(ratio, "")} times higher.`,
      pass: ratio > 1 && ratio < 4 / 3 && c.out("sigmaLoc") > c.out("shotLimit"),
    };
  },
});
