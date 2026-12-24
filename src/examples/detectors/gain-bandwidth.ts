import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/gain-bandwidth",
  title: "Amplifying a photodiode signal a hundred times",
  scenario:
    "A photodiode signal has to be amplified 100 times. The operational amplifier has a gain-bandwidth product of 10 MHz and an open-loop gain of 100 000. " +
    "Which bandwidth is left, and would two stages do better?",
  inputs: { gainDC: 100000, gbwProduct: 10000000, feedbackFraction: 0.01 },
  results: ["closedLoopGain", "closedLoopBandwidth", "openLoopBandwidth"],
  steps(c) {
    return [
      `With 1 % of the output fed back, the gain is ${c.output("closedLoopGain")}, just under the 100 set by the resistors.`,
      `The bandwidth is ${c.value(c.out("closedLoopBandwidth") / 1000, "kHz")}. Without feedback it would be ${c.output("openLoopBandwidth")}.`,
      `Gain is paid for with bandwidth. Two stages with a gain of 10 each have 1 MHz apiece and ${c.value(1000 * Math.sqrt(Math.SQRT2 - 1), "kHz")} together, more than six times as much.`,
      "The noise of the first stage counts ten times more than that of the second, so the better amplifier goes in front.",
    ];
  },
  check(c) {
    const product = c.out("closedLoopGain") * c.out("closedLoopBandwidth");
    return {
      text:
        `Gain times bandwidth is ${c.value(product / 1e6, "MHz")} with feedback and 100 000 × ${c.value(c.out("openLoopBandwidth"), "Hz")} = 10 MHz without: the same. ` +
        `The gain stays 0.1 % below 100, which is one part in 100 000 × 0.01 = 1000.`,
      pass: Math.abs(product / 1e7 - 1) < 1e-6 && Math.abs(100 - c.out("closedLoopGain") - 0.1) < 0.001,
    };
  },
});
