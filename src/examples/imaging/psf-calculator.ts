import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/psf-calculator",
  title: "Focus of a 0.63 NA water-immersion objective at 532 nm",
  scenario:
    "A scanning microscope focuses a 532 nm laser into water with an effective NA of 0.63. The size of the focus sets the " +
    "lateral resolution and the scan step.",
  inputs: { wavelength: 532, na: 0.63, refractiveIndex: 1.33 },
  results: ["lateralFwhm", "airyRadius", "axialFwhm"],
  steps(c) {
    return [
      `The first dark ring of the Airy pattern has a radius of 0.61 λ/NA = ${c.output("airyRadius")}.`,
      `The bright core is narrower: its full width at half maximum is ${c.output("lateralFwhm")}.`,
      `Two samples per width need a scan step of ${c.value(c.out("lateralFwhm") / 2, "nm")} or less.`,
      `Along the axis the focus is ${c.output("axialFwhm")} long, ${c.value(c.out("axialFwhm") / c.out("lateralFwhm"), "", 2)} ` +
        "times its width.",
    ];
  },
  check(c) {
    const printed = 0.43;
    return {
      text:
        "Zhang et al. (J. Biomed. Opt. 17, 020501, 2012) print 0.51 λ/NA ≈ 0.43 µm for this wavelength and NA. The page gives " +
        `${c.value(c.out("lateralFwhm") / 1000, "µm")}.`,
      pass: Math.abs(c.out("lateralFwhm") / 1000 - printed) < 0.005,
    };
  },
});
