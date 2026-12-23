import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/digital-holography",
  title: "Lensless microscope with 3.45 µm pixels",
  scenario:
    "A lensless microscope records in-line holograms at 532 nm. The sample is 0.5 mm wide and sits 60 mm in front of a sensor with 2048 pixels of 3.45 µm. " +
    "What detail can it resolve, and may the sample move closer?",
  inputs: { pixelSizeUm: 3.45, propagationDistanceMm: 60 },
  results: ["na", "resolution", "depthOfFocus", "inlineMinDistance"],
  steps(c) {
    return [
      `The sensor is ${c.output("sensorSize")} wide. Seen from 60 mm away it collects light within a numerical aperture of ${c.output("na")}.`,
      `The resolution is then λ/(2NA) = ${c.output("resolution")}, a little coarser than a pixel.`,
      `Moving closer helps only down to ${c.output("inlineMinDistance")}. Nearer than that, the fringes at the edge of the sensor become finer than two pixels and are recorded wrongly.`,
      `The focus is set afterwards in the computer. Each plane is sharp over about ${c.output("depthOfFocus")}.`,
    ];
  },
  check(c) {
    const angle = Math.atan((c.out("sensorSize") + 0.5) / 2 / 60);
    const fringe = 0.532 / Math.sin(angle);
    return {
      text:
        `The steepest light runs from one edge of the sample to the far edge of the sensor, at ${c.value((angle * 180) / Math.PI, "°")}. It makes fringes ${c.value(fringe, "µm")} apart, ` +
        `more than the 6.90 µm of two pixels, so 60 mm is far enough.`,
      pass: fringe > 6.9 && c.out("inlineMinDistance") < 60 && Math.abs(0.532 / (2 * c.out("na")) / c.out("resolution") - 1) < 1e-3,
    };
  },
});
