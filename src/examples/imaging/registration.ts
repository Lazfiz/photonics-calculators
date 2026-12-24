import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/registration",
  title: "Overlaying two colour channels",
  scenario:
    "Two cameras of 2048 × 2048 pixels, 108 nm each in the sample, record two colours. The images are turned by 0.1° and shifted by a few pixels. " +
    "20 beads, each located to 0.2 pixel, serve as reference. How well do the channels match afterwards?",
  inputs: { transformation: "rigid", imageSize: 2048, pixelSizeNm: 108, rotationDeg: 0.1, translationX: 3, translationY: 2, numControlPoints: 20, fle: 0.2 },
  results: ["rmsDisplacement", "treRms", "treCorner", "fre"],
  steps(c) {
    return [
      `Uncorrected, the images are ${c.output("rmsDisplacement")} apart on average, and up to ${c.output("maxDisplacement")} in a corner.`,
      `After the correction ${c.output("treRms")} remain on average. In the corners it is ${c.output("treCorner")}, because the angle error acts over a longer distance there.`,
      `The beads themselves still miss each other by ${c.output("fre")}. That is the error of locating each bead. It is not the error of the overlay, although it is often quoted as such.`,
      "The number assumes that the images differ only by a shift and a turn. Two colours usually also differ in magnification and distortion. If the beads miss by clearly more than expected, a model with scale or shear is needed.",
    ];
  },
  check(c) {
    const fle = 0.2 * 108;
    const residual = fle * Math.sqrt(1 - 3 / 40);
    const model = Math.sqrt(fle ** 2 - residual ** 2);
    return {
      text:
        `20 beads give 40 coordinates, and shift and turn use up 3 of them. Of the ${c.value(fle, "nm")} per bead, √(37/40) stays visible: ${c.value(residual, "nm")}. ` +
        `The part that went into the fit is √(${c.value(fle, "")}² − ${c.value(residual, "")}²) = ${c.value(model, "nm")}, and that is the error of the overlay.`,
      pass: Math.abs(residual / c.out("fre") - 1) < 1e-3 && Math.abs(model / c.out("treRms") - 1) < 0.01,
    };
  },
});
