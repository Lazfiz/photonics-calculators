import { k_B, T0_CELSIUS } from "../../physics/constants";
import { defineExample } from "../types";

/** Feedback resistor of the scenario's transimpedance amplifier, Ω, and its temperature, K. */
const R_FEEDBACK = 10e3;
const T = T0_CELSIUS + 22;

export default defineExample({
  href: "/detectors/shot-noise",
  title: "Shot noise of 100 µW on an InGaAs photodiode",
  scenario:
    "A 1550 nm receiver puts 100 µW on an InGaAs photodiode with 0.9 A/W responsivity, which gives 90 µA. A " +
    "transimpedance amplifier with a 10 kΩ feedback resistor and 10 MHz bandwidth follows. The question is whether the " +
    "receiver is limited by shot noise or by the resistor.",
  inputs: { photocurrent: 9e-5, bandwidth: 1e7 },
  results: ["iShot", "snrAmplitude", "snrPower"],
  steps(c) {
    return [
      `The shot noise current is √(2qIB) = √(2 × q × 90 µA × 10 MHz) = ${c.value(c.out("iShot") * 1e9, "nA")} rms.`,
      `Against the 90 µA signal that is an amplitude SNR of ${c.output("snrAmplitude")}, or a ` +
        `power SNR, its square, of ${c.output("snrPower")}.`,
      "The 10 kΩ feedback resistor adds Johnson noise √(4kTB/R) at 22 °C, " +
        `${c.value(Math.sqrt((4 * k_B * T * (c.inputs.bandwidth as number)) / R_FEEDBACK) * 1e9, "nA")} rms.`,
    ];
  },
  check(c) {
    const thermal = Math.sqrt((4 * k_B * T * (c.inputs.bandwidth as number)) / R_FEEDBACK);
    const ratio = c.out("iShot") / thermal;
    return {
      text:
        `The shot noise is ${c.value(ratio, "", 3)} times the resistor's noise, so the receiver is shot-noise limited at ` +
        `this power. The two SNRs agree: ${c.output("snrAmplitude")}² = ${c.value(c.out("snrAmplitude") ** 2, "", 3)}.`,
      pass: ratio > 1 && Math.abs(c.out("snrAmplitude") ** 2 / c.out("snrPower") - 1) < 1e-9,
    };
  },
});
