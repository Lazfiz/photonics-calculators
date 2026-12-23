import { k_B, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/photodiode-tia-noise",
  title: "Noise floor of a 100 kHz InGaAs receiver",
  scenario:
    "An InGaAs photodiode with 80 % quantum efficiency at 1550 nm feeds a transimpedance amplifier with a 100 kΩ feedback " +
    "resistor. A filter limits the band to 100 kHz. What is the weakest power it can tell from noise?",
  inputs: {
    wavelength: 1550, qe: 0.8, inputNoiseCurrent: 2, inputNoiseVoltage: 5, inputCapacitance: 10, gbw: 500, bandwidth: 0.1,
    feedbackResistance: 0.1, temperature: 300,
  },
  results: ["nep", "noiseDensity", "inputNoise", "outputNoise"],
  steps(c) {
    return [
      `The diode gives ${c.output("responsivity")}.`,
      `The amplifier alone could reach ${c.value(c.out("tiaBandwidth") / 1e6, "MHz")}, so the filter sets the noise band of ` +
        `${c.value(c.out("enbw") / 1e3, "kHz")}.`,
      `Feedback resistor and amplifier together make ${c.output("noiseDensity")} at the input, ` +
        `${c.value(c.out("inputNoise") * 1e12, "pA")} rms over the band.`,
      `Divided by the responsivity, that is a noise-equivalent power of ${c.value(c.out("nep") * 1e12, "pW")}. ` +
        `The amplifier output shows ${c.value(c.out("outputNoise") * 1e3, "µV")} rms.`,
    ];
  },
  check(c) {
    const R = (c.inputs.feedbackResistance as number) * 1e6;
    const johnson = Math.sqrt((4 * k_B * (c.inputs.temperature as number)) / R) * 1e15;
    const current = (c.out("noiseDensity") * 1e-15) ** 2 / (2 * q);
    return {
      text:
        `The resistor's Johnson noise alone, √(4k_BT/R_f), is ${c.value(johnson, "fA/√Hz")}. It has to be a floor under the total, and it ` +
        `accounts for nearly all of it. Shot noise would equal the total at ${c.value(current * 1e6, "µA")} of photocurrent, ` +
        `${c.value(current * R * 1e3, "mV")} at the output.`,
      pass: johnson < c.out("noiseDensity") && johnson > 0.95 * c.out("noiseDensity"),
    };
  },
});
