import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/michelson-interferometer",
  title: "Coherence of a red LED in a Michelson interferometer",
  scenario:
    "A red LED at 630 nm with a 400 cm⁻¹ wide spectrum (about 16 nm) lights a Michelson interferometer. One arm is " +
    "5 µm longer than the other. How visible are the fringes, and how far can the arms differ before they wash out?",
  inputs: {
    type: "michelson", wavelength: 0.63, nLines: 1, lineSpacing: 300, linewidth: 400, maxOPD: 100, nPoints: 512, armDiff: 5,
    splitR: 0.5, reflectivity: 0.95, reflectivity2: 0.95, apodization: "boxcar",
  },
  results: ["opd", "fringeOrder", "visibility", "halfVisibilityOpd"],
  steps(c) {
    return [
      `The light crosses the longer arm twice, so a 5 µm difference is an optical path difference of ${c.output("opd")}: ` +
        `${c.output("fringeOrder")} wavelengths.`,
      `For a Gaussian line the fringe visibility falls as exp(−(πΔσ·OPD)²/(4 ln 2)); here it is ${c.output("visibility")}.`,
      `The visibility halves at an OPD of ${c.output("halfVisibilityOpd")}. White-light and LED interferometry use this ` +
        "short coherence to find the zero path difference to within a few micrometres.",
    ];
  },
  check(c) {
    const dsigma = c.inputs.linewidth as number; // cm⁻¹
    const opd = 2 * (c.inputs.armDiff as number) * 1e-4; // cm
    const V = Math.exp(-((Math.PI * dsigma * opd) ** 2) / (4 * Math.LN2));
    const half = ((2 * Math.LN2) / (Math.PI * dsigma)) * 1e4;
    return {
      text:
        `exp(−(π × 400 cm⁻¹ × 10 µm)²/(4 ln 2)) = ${c.value(V, "", 3)}, and the half-visibility OPD 2 ln 2/(πΔσ) = ` +
        `${c.value(half, "µm")}.`,
      pass: Math.abs(V / c.out("visibility") - 1) < 1e-9 && Math.abs(half / c.out("halfVisibilityOpd") - 1) < 1e-9,
    };
  },
});
