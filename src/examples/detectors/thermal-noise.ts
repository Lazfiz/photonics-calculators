import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/thermal-noise",
  title: "Noise floor of a 50 Ω receiver with 1 GHz of bandwidth",
  scenario:
    "A fast photodiode drives a 50 Ω oscilloscope input at room temperature, 295 K, with 1 GHz of bandwidth. The thermal " +
    "noise of the 50 Ω sets the smallest pulse worth looking for.",
  inputs: { resistance: 50, temperature: 295, bandwidth: 1e9 },
  results: ["voltage", "current", "powerDbm"],
  steps(c) {
    return [
      `The open-circuit noise voltage is √(4k_BTRB) = ${c.value(c.out("voltage") * 1e6, "µV")} rms.`,
      `As a current source the resistor gives √(4k_BTB/R) = ${c.value(c.out("current") * 1e9, "nA")} rms.`,
      `A diode of 0.5 A/W therefore needs ${c.value((c.out("current") * 1e6) / 0.5, "µW")} of peak power to match the noise. ` +
        "The oscilloscope's own amplifier adds more.",
      `The power the resistor can deliver to a matched load is k_BTB = ${c.output("powerDbm")}.`,
    ];
  },
  check(c) {
    const rule = -174 + 10 * Math.log10(c.inputs.bandwidth as number);
    return {
      text:
        `The radio engineer's figure is −174 dBm in 1 Hz at 290 K. 1 GHz adds ${c.value(10 * Math.log10(c.inputs.bandwidth as number), "dB", 2)}, which makes ${c.value(rule, "dBm")}, against ` +
        `${c.output("powerDbm")} here.`,
      pass: Math.abs(rule - c.out("powerDbm")) < 0.15,
    };
  },
});
