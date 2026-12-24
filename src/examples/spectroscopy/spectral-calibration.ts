import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/spectral-calibration",
  title: "A straight line is not enough",
  scenario:
    "A compact spectrograph with a 1200 line/mm grating and 100 mm focal length is calibrated with six lines of a mercury lamp. " +
    "It should give wavelengths to 0.1 nm over the whole camera. Which fit does that take?",
  inputs: { grooveDensity: 1200, centerWl: 500, focalLength: 100, pixelPitch: 12.5, pixelCount: 2048 },
  results: ["maxError1", "maxError2", "maxError3", "theorySlope"],
  steps(c) {
    return [
      `The camera covers ${c.output("lambdaLow")} to ${c.output("lambdaHigh")}, about ${c.output("theorySlope")} in the middle.`,
      `A straight line through the lamp lines is off by up to ${c.output("maxError1")}, ${c.value(c.out("maxError1") / c.out("theorySlope"), "pixels", 1)}. A quadratic fit still misses by ${c.output("maxError2")}.`,
      `The cubic fit stays within ${c.output("maxError3")} everywhere and meets the goal.`,
      `The residuals at the lamp lines flatter the poorer fits: the straight line shows only ${c.output("rms1")} there. The large errors sit at the ends of the camera, where no lamp line helps.`,
    ];
  },
  check(c) {
    const d = 1e6 / 1200, b = (c.out("beta0") * Math.PI) / 180, a = (c.out("incidence") * Math.PI) / 180;
    const slope = (d * Math.cos(b) * 0.0125) / 100, centre = d * (Math.sin(a) + Math.sin(b));
    return {
      text:
        `The grating equation gives d · cos β/f × 12.5 µm = ${c.value(slope, "nm/px")} in the middle of the camera. ` +
        `With the two angles, d (sin α + sin β) returns ${c.value(centre, "nm", 4)}, the wavelength the instrument is set to.`,
      pass: Math.abs(slope / c.out("theorySlope") - 1) < 1e-6 && Math.abs(centre / 500 - 1) < 1e-6 && c.out("maxError3") < 0.1 && c.out("maxError2") > 0.1,
    };
  },
});
