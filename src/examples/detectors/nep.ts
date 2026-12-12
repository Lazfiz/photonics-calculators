import { k_B, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/nep",
  title: "NEP of an InGaAs photodiode on a 1 MΩ load",
  scenario:
    "A 1 mm InGaAs photodiode (0.9 A/W, 1 nA dark current) measures a slowly chopped signal in a 1 kHz bandwidth. " +
    "Its current is read across a 1 MΩ resistor at room temperature, 295 K. What is the weakest signal it can see?",
  inputs: { darkCurrent: 1, responsivity: 0.9, bandwidth: 1000, temperature: 295, loadResistor: 1e6, detectorArea: 0.785 },
  results: ["noiseCurrent", "nep", "nepSpectral", "detectivity"],
  steps(c) {
    return [
      `The dark current's shot noise is √(2q i_dark B) = ${c.output("shotNoise")}; the resistor's Johnson noise ` +
        `√(4kTB/R) = ${c.output("thermalNoise")} is seven times larger.`,
      `Together they make ${c.output("noiseCurrent")} rms. Dividing by the responsivity gives NEP = ` +
        `${c.output("nep")} in 1 kHz, or ${c.output("nepSpectral")}.`,
      `Normalized to the 0.785 mm² area, D* = ${c.output("detectivity")}. The load resistor, not the diode, sets ` +
        "the limit: a larger resistor would lower it.",
    ];
  },
  check(c) {
    const B = c.inputs.bandwidth as number;
    const shot = Math.sqrt(2 * q * (c.inputs.darkCurrent as number) * 1e-9 * B);
    const john = Math.sqrt((4 * k_B * (c.inputs.temperature as number) * B) / (c.inputs.loadResistor as number));
    const nep = Math.sqrt(shot ** 2 + john ** 2) / (c.inputs.responsivity as number);
    const dstar = Math.sqrt((c.inputs.detectorArea as number) * 1e-2 * B) / nep;
    return {
      text:
        `√((${c.value(shot, "A")})² + (${c.value(john, "A")})²)/0.9 A/W = ${c.value(nep, "W")}, and √(A B)/NEP with A in cm² ` +
        `gives ${c.value(dstar, "cm·Hz^½/W")}.`,
      pass: Math.abs(nep / c.out("nep") - 1) < 1e-6 && Math.abs(dstar / c.out("detectivity") - 1) < 1e-6,
    };
  },
});
