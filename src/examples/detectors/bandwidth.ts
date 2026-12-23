import { k_B, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/bandwidth",
  title: "Photodiode on a 1 kΩ load at 10 MHz",
  scenario:
    "A photodiode with 10 pF of capacitance drives a 1 kΩ resistor. The signal of 5 µA has to be measured with 10 MHz of bandwidth at room temperature. " +
    "Is the circuit fast enough, and which noise dominates?",
  inputs: { bandwidth: 1e7, photoCurrent: 5e-6 },
  results: ["fc", "vJohnson", "vShot", "vTotal"],
  steps(c) {
    return [
      `The resistor and the capacitance limit the bandwidth to 1/(2πRC) = ${c.value(c.out("fc") / 1e6, "MHz")}. The 10 MHz fit, with a little to spare.`,
      `The resistor adds ${c.value(c.out("vJohnson") * 1e6, "µV")} of thermal noise, the photocurrent only ${c.value(c.out("vShot") * 1e6, "µV")} of shot noise. ` +
        `Together they make ${c.value(c.out("vTotal") * 1e6, "µV")}.`,
      `The signal is 5 µA × 1 kΩ = 5 mV, ${c.value(0.005 / c.out("vTotal"), "")} times the noise.`,
      "A larger resistor would favour the signal but slow the circuit down. A transimpedance amplifier avoids that choice, because it holds the voltage across the diode still.",
    ];
  },
  check(c) {
    const crossover = (2 * k_B * 300) / (q * 1000);
    const share = (c.out("vShot") / c.out("vJohnson")) ** 2;
    return {
      text:
        `Shot noise equals thermal noise when the signal voltage is 2k_BT/q = ${c.value(crossover * 1e6, "mV")}, whatever the resistor: here at ${c.value(crossover * 1e6, "µA")}. ` +
        `At 5 µA the noise powers have the ratio ${c.value(share, "")}, the same as 5 µA to that current.`,
      pass: Math.abs(share / (5e-6 / crossover) - 1) < 1e-6 && c.out("fc") > 1e7 && Math.abs(crossover * 1e6 - 51.7) < 0.1,
    };
  },
});
