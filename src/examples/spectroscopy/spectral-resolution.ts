import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/spectral-resolution",
  title: "Seeing the yellow sodium line as two",
  scenario:
    "The yellow light of a sodium lamp consists of two lines at 589.0 and 589.6 nm. A small spectrometer has a focal length of 200 mm, a grating with 1200 lines per mm and a 50 µm slit. " +
    "Can it separate them?",
  inputs: { mode: "grating", grooveDensity: 1200, focalLength: 200, slitWidth: 50, gratingWL: 589.3, gratingWidth: 25 },
  results: ["reciprocalDispersion", "slitLimit", "diffractionLimit", "resolution"],
  steps(c) {
    return [
      `Behind the grating the spectrum spreads out by ${c.output("reciprocalDispersion")}. The two lines are ${c.value(0.6 / c.out("reciprocalDispersion") * 1e3, "µm")} apart in the image.`,
      `The grating widens the image of the 50 µm slit to ${c.value((c.out("slitLimit") / c.out("reciprocalDispersion")) * 1e3, "µm", 2)}, which corresponds to ${c.output("slitLimit")}. The grating itself could resolve ${c.output("diffractionLimit")}, so the slit sets the limit.`,
      `${c.output("resolution")} is about a third of the 0.6 nm between the lines. They are clearly separate.`,
      "With a slit of 150 µm they would merge. A camera with large pixels or a badly focused lens also widens the lines, and neither is included here.",
    ];
  },
  check(c) {
    const d = 1e6 / 1200;
    const blur = (d * Math.cos((10 * Math.PI) / 180) * 0.05) / 200;
    return {
      text:
        `The grooves are ${c.value(d, "nm")} apart. Seen from the first mirror, 200 mm away, the slit covers an angle of 0.05/200. At an incidence of 10° that blurs the wavelength by d cos α × 0.05/200 = ${c.value(blur, "nm")}.`,
      pass: Math.abs(blur / c.out("slitLimit") - 1) < 1e-6,
    };
  },
});
