import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/photonic-crystal",
  title: "Photonic crystal fibre for a 1064 nm white-light source",
  scenario:
    "Short pulses at 1064 nm turn into white light in a fibre whose dispersion is just above zero at that wavelength. Ordinary glass fibre is far below. " +
    "A silica fibre has air holes of 1.6 µm, spaced 3.2 µm apart. Does it fit?",
  inputs: { pitch: 3.2, holeDiameter: 1.6, wavelength: 1064 },
  results: ["dispersion", "materialDispersion", "waveguideDispersion", "cutoffWavelength", "mfd"],
  steps(c) {
    return [
      `Silica alone has ${c.output("materialDispersion")} at 1064 nm. The air holes add ${c.output("waveguideDispersion")}, which lifts the total to ${c.output("dispersion")}: just above zero, as wanted.`,
      `A second mode appears only below ${c.output("cutoffWavelength")}, so the pump light travels in one mode.`,
      `The mode is ${c.output("mfd")} wide, much less than the 6 µm or so of an ordinary fibre at this wavelength. The small area raises the intensity and shortens the fibre that is needed.`,
      "The result reacts to the hole size. A few percent in drawing the fibre move the zero by many nanometres, so the finished fibre is measured.",
    ];
  },
  check(c) {
    const core = 2 * 3.2 - 1.6;
    const V = ((2 * Math.PI * 3.2) / Math.sqrt(3) / 1.064) * c.out("na");
    return {
      text:
        `The six holes around the core leave 2 × 3.2 − 1.6 = ${c.value(core, "µm")} of glass between them, and the mode fills ${c.value((100 * c.out("mfd")) / core, "%", 2)} of that. ` +
        `With a core radius of Λ/√3, V is ${c.value(V, "")}, a little below the 2.405 at which a second mode appears.`,
      pass: Math.abs(V / c.out("vEff") - 1) < 1e-3 && V < 2.405 && c.out("mfd") < core && c.out("mfd") > 0.7 * core,
    };
  },
});
