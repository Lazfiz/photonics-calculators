import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/fov-calculator",
  title: "Field of view and sampling of a 40×/0.95 objective on an sCMOS",
  scenario:
    "A 40×, 0.95 NA objective images green fluorescence at 520 nm onto an sCMOS camera with a 13.3 × 13.3 mm sensor and " +
    "6.5 µm pixels, through a 1× camera port. The user wants the field of view and whether the pixels resolve what the " +
    "objective delivers.",
  inputs: { sensorW: 13.3, sensorH: 13.3, mag: 40, pixelSize: 6.5, na: 0.95, wavelength: 520 },
  results: ["fovWidth", "pixelFootprint", "nyquistPixel", "samplingRatio", "nyquistMag"],
  steps(c) {
    return [
      `The sensor sees the sample shrunk by the magnification: ${c.input("sensorW")} / 40 = ${c.output("fovWidth")} square.`,
      `Each pixel covers p / M = ${c.output("pixelFootprint")} of the sample.`,
      `The objective passes spatial frequencies up to 2NA/λ. Sampling them needs a pixel of λ / (4NA) = ` +
        `${c.output("nyquistPixel")} at the sample.`,
      `The pixel is ${c.output("samplingRatio")} times that, so the image is slightly undersampled. Nyquist needs ` +
        `${c.output("nyquistMag")}, for example a 1.2× tube lens.`,
    ];
  },
  check(c) {
    const mag = c.inputs.mag as number;
    const viaRatio = mag * c.out("samplingRatio");
    return {
      text:
        `Raising the magnification by the sampling ratio must reach Nyquist: 40 × ${c.output("samplingRatio")} = ` +
        `${c.value(viaRatio, "×")}, the page's ${c.output("nyquistMag")}.`,
      pass: Math.abs(viaRatio / c.out("nyquistMag") - 1) < 1e-9 && c.out("samplingRatio") > 1,
    };
  },
});
