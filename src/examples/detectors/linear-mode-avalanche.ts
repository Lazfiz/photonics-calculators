import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/linear-mode-avalanche",
  title: "Weakest signal of an avalanche photodiode at gain 60",
  scenario:
    "A silicon avalanche photodiode has 30 A/W at 960 nm with a gain of 60, an excess noise factor of 3.7 and 1 nA of dark " +
    "current after the gain. The case is from a note of the Gray Cancer Institute on photodiodes. The bandwidth is 100 Hz and no " +
    "light falls on it.",
  inputs: {
    material: "custom", gain: 60, ionizationRatio: 0.0296, quantumEff: 0.6457, bandwidth: 100, darkCurrent: 1.6667e-11, wavelength: 960,
    incidentPower: 0, loadResistance: 1e9, temperature: 300,
  },
  results: ["excessNoise", "totalNoise", "nep"],
  steps(c) {
    return [
      `Before the gain the diode gives ${c.output("responsivity")}, and 1 nA/60 of its dark current is multiplied.`,
      `An ionization ratio of 0.0296 reproduces the excess noise factor of ${c.output("excessNoise")}: the gain fluctuates, which nearly ` +
        "quadruples the noise power.",
      `The noise is M√(2qI_dFB) = ${c.output("totalNoise")}. The large load resistor adds only ${c.output("thermalNoise")}.`,
      `Divided by the ${c.value(60 * c.out("responsivity"), "A/W")} after the gain, that equals ${c.output("nep")} of light.`,
    ];
  },
  check(c) {
    return {
      text:
        `The note prints 2.6 × 10⁻¹² A and 8.6 × 10⁻¹⁴ W. The page is ${c.value(100 * (c.out("totalNoise") / 2.6e-12 - 1), "%", 2)} and ` +
        `${c.value(100 * (c.out("nep") / 8.6e-14 - 1), "%", 2)} higher; the note gives two digits.`,
      pass: Math.abs(c.out("totalNoise") - 2.6e-12) < 0.1e-12 && Math.abs(c.out("nep") - 8.6e-14) < 0.35e-14,
    };
  },
});
