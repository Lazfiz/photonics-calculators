import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/fabry-perot-filter",
  title: "A 0.2 mm quartz etalon with 90 % mirrors",
  scenario:
    "A solid etalon of fused quartz (n = 1.457), 0.2 mm thick and coated to 90 % on both faces, is placed in a 632.8 nm beam to " +
    "pick out one line. How narrow is its pass band, and how far away is the next one?",
  inputs: { nCavity: 1.457, spacing: 200000, reflectance: 0.9, wlCenter: 632.8 },
  results: ["finesse", "fwhm", "fsrWavelength", ["peakWavelength", 5]],
  steps(c) {
    return [
      `The pass bands repeat every c/(2nd) = ${c.output("fsrFrequency")}, or ${c.output("fsrWavelength")} at this wavelength.`,
      `Mirrors of 90 % give a finesse of ${c.output("finesse")}, so each band is ${c.output("fwhm")} wide.`,
      `The nearest band is centred on ${c.output("peakWavelength", 6)}, order ${c.output("order")}. A small tilt moves it to shorter wavelengths, ` +
        "which is how an etalon is tuned.",
      "The figures assume flat, loss-free mirrors. Scattering and surface errors make the bands wider and dimmer.",
    ];
  },
  check(c) {
    const ratio = c.out("fsrWavelength") / c.out("fwhm");
    return {
      text:
        "Peterson and Yariv (Appl. Opt. 5, 985, 1966) print a finesse of 30 for a quartz etalon with 90 % mirrors and no scattering. " +
        `Band spacing over band width is ${c.value(ratio, "")} here.`,
      pass: Math.abs(c.out("finesse") - 30) < 0.5 && Math.abs(ratio / c.out("finesse") - 1) < 0.01,
    };
  },
});
