import { defineExample } from "../types";

export default defineExample({
  href: "/materials/polymer-optics",
  title: "Light caught in a scintillating plastic fibre",
  scenario:
    "A particle detector uses fibres with a polystyrene core and an acrylic (PMMA) cladding. A particle makes the core glow blue at 450 nm in all directions. " +
    "How much of that light stays in the fibre?",
  inputs: { polymer: "ps", cladding: "pmma", wavelength: 450 },
  results: [["n", 4], ["claddingIndex", 4], "na", "reflectance"],
  steps(c) {
    return [
      `Polystyrene has an index of ${c.output("n", 4)} at 450 nm and the cladding ${c.output("claddingIndex", 4)}. The numerical aperture is ${c.output("na")}.`,
      `Light stays inside if it runs within ${c.value((Math.acos(c.out("claddingIndex") / c.out("n")) * 180) / Math.PI, "°")} of the axis.`,
      `That is ${c.value(50 * (1 - c.out("claddingIndex") / c.out("n")), "%")} of the glow towards each end. A mirror at the far end nearly doubles the signal.`,
      `At the end face another ${c.output("reflectance")} is reflected back, unless the detector is joined with an index-matching gel.`,
    ];
  },
  check(c) {
    const angle = Math.acos(c.out("claddingIndex") / c.out("n"));
    const outside = Math.asin(c.out("na"));
    return {
      text:
        `Leaving into air, ${c.value((angle * 180) / Math.PI, "°")} becomes ${c.value((outside * 180) / Math.PI, "°")}, and n sin θ = ${c.value(c.out("n") * Math.sin(angle), "")} is the numerical aperture again. ` +
        "The share counts only rays that cross the axis. Rays that spiral around it add some more.",
      pass: Math.abs((c.out("n") * Math.sin(angle)) / c.out("na") - 1) < 1e-6,
    };
  },
});
