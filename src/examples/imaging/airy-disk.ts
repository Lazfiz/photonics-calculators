import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/airy-disk",
  title: "Diffraction-limited spot of a 0.9 NA objective at 488 nm",
  scenario:
    "A 60×, 0.9 NA air objective images 40 nm gold beads in 488 nm scattered light onto a camera with 6.5 µm pixels. " +
    "The beads are far smaller than the spot, so each shows the objective's diffraction-limited spot. Before buying " +
    "the camera, the user checks that its pixels are fine enough to sample it.",
  inputs: { wavelength: 488, na: 0.9 },
  results: ["airyRadius", "fwhm", "abbeLimit"],
  steps(c) {
    return [
      `The first dark ring of the Airy pattern lies at r = 0.61 λ / NA = ${c.output("airyRadius")} from the centre: ` +
        "the Rayleigh resolution.",
      `The central peak is ${c.output("fwhm")} wide at half its height (0.514 λ / NA).`,
      `Abbe's limit λ / (2 NA) = ${c.output("abbeLimit")} is the finest grating period the objective can transmit.`,
    ];
  },
  check(c) {
    const atCamera = 60 * c.out("airyRadius");
    const pixels = atCamera / 6.5;
    return {
      text:
        `At the camera the Airy radius is 60 × ${c.output("airyRadius")} = ${c.value(atCamera, "µm")}, ` +
        `${c.value(pixels, "", 2)} pixels of 6.5 µm. Nyquist asks for at least 2, so the camera samples the spot finely enough.`,
      pass: pixels >= 2,
    };
  },
});
