import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/plenoptic-camera",
  title: "Refocusing a portrait after the shot",
  scenario:
    "A camera with an 85 mm f/2.8 lens gets an array of 125 µm microlenses in front of its 4000 × 4000 pixel sensor. The subject is 50 cm away. " +
    "Over which range can the picture be refocused later, and what resolution remains?",
  inputs: { mainLensFocalMm: 85, mainFNumber: 2.8, focusDistanceM: 0.5, microLensFocalMm: 0.35, microLensPitchUm: 125, pixelPitchUm: 9, sensorWidthPx: 4000, sensorHeightPx: 4000 },
  results: ["pixelsAcross", "lensletsX", "refocusNear", "refocusFar", "microImageFill"],
  steps(c) {
    return [
      `Each microlens covers ${c.value(c.out("pixelsAcross"), "pixels", 2)} across. They record from which direction the light came.`,
      `The final picture has one point per microlens. The sensor of 16 megapixels gives an image of ${c.value(c.out("lensletsX"), "")} × ${c.value(c.out("lensletsY"), "")} points. That is the price.`,
      `In return the focus can be moved from ${c.value(100 * c.out("refocusNear"), "cm")} to ${c.value(100 * c.out("refocusFar"), "cm")} afterwards. A normal camera at f/2.8 with the same blur of 125 µm would keep ±${c.output("imageDofConventional")} at the sensor, this one ±${c.output("imageRefocusRange")}.`,
      "Microlenses and main lens have the same f-number, so the small images just touch. These limits are geometric; a published prototype reached about half of the range.",
    ];
  },
  check(c) {
    const v = 1 / (1 / 85 - 1 / 500);
    const object = (image: number) => 1 / (1 / 85 - 1 / image);
    const d = 13 * 2.8 * 0.125;
    return {
      text:
        `The lens images 500 mm to ${c.value(v, "mm", 4)}. The refocusing range there is 13 × 2.8 × 0.125 mm = ${c.value(d, "mm")} to each side. ` +
        `Traced back through the lens, the ends lie at ${c.value(object(v + d) / 10, "cm")} and ${c.value(object(v - d) / 10, "cm")}.`,
      pass: Math.abs(object(v + d) / 1e3 / c.out("refocusNear") - 1) < 1e-6 && Math.abs(object(v - d) / 1e3 / c.out("refocusFar") - 1) < 1e-6,
    };
  },
});
