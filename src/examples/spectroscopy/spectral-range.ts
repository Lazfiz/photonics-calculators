import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/spectral-range",
  title: "Can a compact spectrometer show the whole visible range at once?",
  scenario:
    "A compact spectrometer has a 600 lines/mm grating, 100 mm mirrors and a camera with 2048 pixels of 12 µm. The centre is set to 620 nm, " +
    "with 30° between the two arms and a 25 µm slit. Which wavelengths land on the camera, and how sharp are they?",
  inputs: {
    grooveDensity: 600, centreWL: 620, deviation: 30, focalLength: 100, detectorWidth: 24.576, detectorPixels: 2048, slitWidth: 25, gratingWidth: 25,
  },
  results: ["lambdaLow", "lambdaHigh", "resolution"],
  steps(c) {
    return [
      `Light meets the grating at ${c.output("incidence")} and leaves at ${c.output("diffraction")}. One millimetre on the camera covers ${c.output("reciprocalDispersion")}.`,
      `The camera sees ${c.output("lambdaLow")} to ${c.output("lambdaHigh")}, a range of ${c.output("range")}. The violet end below that is lost.`,
      `The resolution is ${c.output("resolution")}. The pixels set it, at two per line; the slit alone would give ${c.output("slitLimit")}, so the two are well matched.`,
      `The second order of ${c.value(c.out("lambdaLow"), "nm")} would fall at ${c.value(2 * c.out("lambdaLow"), "nm")}, just past the red end. Any light below ` +
        `${c.value(c.out("lambdaHigh") / 2, "nm")} has to be blocked with a filter, or it shows up there.`,
    ];
  },
  check(c) {
    const rad = Math.PI / 180, d = 1e6 / 600;
    const edge = Math.atan(12.288 / 100) / rad;
    const at = (beta: number) => d * (Math.sin(c.out("incidence") * rad) + Math.sin(beta * rad));
    const low = at(c.out("diffraction") - edge), high = at(c.out("diffraction") + edge);
    return {
      text:
        `The ends of the camera lie ${c.value(edge, "°")} to either side. The grating equation d(sin α + sin β) puts ${c.value(low, "nm")} and ` +
        `${c.value(high, "nm")} there.`,
      pass: Math.abs(low / c.out("lambdaLow") - 1) < 1e-6 && Math.abs(high / c.out("lambdaHigh") - 1) < 1e-6 && 2 * c.out("lambdaLow") > c.out("lambdaHigh"),
    };
  },
});
