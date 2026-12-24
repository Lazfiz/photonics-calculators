import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/libs-analysis",
  title: "Electron density of a laser spark on limestone",
  scenario:
    "A laser spark on limestone emits a calcium line near 500 nm. After the instrument is taken out, the line is 0.12 nm wide. Its Stark half-width at 10¹⁶ cm⁻³ is taken as 0.01 nm. " +
    "How dense is the plasma, and is it in equilibrium?",
  inputs: { solve: "ne", measuredWidth: 0.12, starkW: 0.01, temperature: 10000, wavelength: 500 },
  results: ["electronDensity", "mcWhirterLimit", "ionisedFraction", "voigtFwhm"],
  steps(c) {
    return [
      `The width grows in proportion to the electron density. 0.12 nm mean ${c.output("electronDensity")}.`,
      `The motion of the atoms adds only ${c.value(c.out("dopplerFwhm") * 1000, "pm")}. The line is broad because of the electrons, so it can serve as a density gauge.`,
      `Equilibrium needs at least ${c.output("mcWhirterLimit")}. The plasma has ${c.value(c.out("electronDensity") / c.out("mcWhirterLimit"), "times", 2)} that. The condition is necessary, though not a proof.`,
      `At 10 000 K ${c.value(100 * c.out("ionisedFraction"), "%")} of the calcium is ionised. Lines of the ion then give a stronger signal than lines of the atom.`,
    ];
  },
  check(c) {
    const L = 0.12, G = c.out("gaussianFwhm");
    const voigt = 0.5346 * L + Math.sqrt(0.2166 * L * L + G * G);
    return {
      text:
        `The full width is twice the half-width, so 2 × 0.01 nm × nₑ/10¹⁶ = 0.12 nm gives 6 × 10¹⁶ cm⁻³. ` +
        `With the instrument the line should look ${c.value(voigt, "nm", 4)} wide by the usual approximation 0.5346 L + √(0.2166 L² + G²), against ${c.output("voigtFwhm", 4)} from the exact shape.`,
      pass: Math.abs(c.out("electronDensity") / 6e16 - 1) < 1e-9 && Math.abs(voigt / c.out("voigtFwhm") - 1) < 1e-3,
    };
  },
});
