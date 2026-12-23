import { hc_eV_nm, k_B, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/detectivity",
  title: "What limits an InGaAs photodiode with a 1 MΩ amplifier?",
  scenario:
    "A 1 mm InGaAs photodiode (0.785 mm², cutoff 1.7 µm, 1 nA dark current) measures weak light at 1550 nm. Its amplifier has a feedback resistor of 1 MΩ. " +
    "Would a better diode help?",
  inputs: { wavelength: 1550, cutoff: 1700, qe: 0.8, darkCurrent: 1, area: 0.785, bandwidth: 1, loadResistance: 1000000 },
  results: ["nepSpectral", "detectorDStar", "systemDStar"],
  steps(c) {
    const equalR = (2 * k_B * 293) / (q * 1e-9);
    return [
      `The diode gives ${c.output("responsivity")}. Over 1 MHz its dark current makes ${c.value(c.out("shotNoise") * 1e12, "pA")} of shot noise.`,
      `The resistor adds ${c.value(c.out("thermalNoise") * 1e12, "pA")} of thermal noise, ${c.value(c.out("thermalNoise") / c.out("shotNoise"), "", 2)} times more. The noise-equivalent power is ` +
        `${c.value(c.out("nepSpectral") * 1e15, "fW/√Hz")}.`,
      `So the diode alone reaches a D* of ${c.output("detectorDStar")}, but the diode with its amplifier only ${c.output("systemDStar")}.`,
      `A better diode would change little. A larger resistor does: at ${c.value(equalR / 1e6, "MΩ")} both noises are equal. The price is bandwidth.`,
    ];
  },
  check(c) {
    const R = (0.8 * 1550) / hc_eV_nm;
    const noise = Math.sqrt(2 * q * 1e-9 + (4 * k_B * 293) / 1e6);
    const nep = noise / R;
    return {
      text:
        `By hand, per √Hz: √(2qI + 4kT/R) = ${c.value(noise * 1e15, "fA")}, over 0.8·1550/1240 = ${c.value(R, "A/W")} is ${c.value(nep * 1e15, "fW")}. With √A = ` +
        `${c.value(Math.sqrt(0.00785), "cm")} that gives a D* of ${c.value(Math.sqrt(0.00785) / nep, "cm·√Hz/W")}.`,
      pass: Math.abs(nep / c.out("nepSpectral") - 1) < 1e-4 && Math.abs(Math.sqrt(0.00785) / nep / c.out("systemDStar") - 1) < 1e-4,
    };
  },
});
