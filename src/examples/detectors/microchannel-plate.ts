import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/microchannel-plate",
  title: "Two microchannel plates for single photons",
  scenario:
    "An image intensifier for single photons uses two microchannel plates. The channels are 10 µm wide and 0.46 mm long, with 900 V on each plate. The photocathode converts 25 % of the photons. " +
    "How large is the pulse of one photon?",
  inputs: { numPlates: 2, channelDiameter: 10, channelLength: 0.46, appliedVoltage: 900 },
  results: ["plateGain", "stackGain", "yieldPerStrike", "wallStrikes", "detectionEfficiency"],
  steps(c) {
    return [
      `The channels are ${c.output("ldRatio", 2)} times as long as wide. An electron hits the wall about ${c.output("wallStrikes")} times and frees ${c.output("yieldPerStrike")} electrons each time.`,
      `One plate multiplies by ${c.output("plateGain")}, two by ${c.output("stackGain")}.`,
      `One photon makes a pulse of ${c.value(c.out("stackGain") * q * 1e15, "fC")}. Within 1 ns into 50 Ω this is ${c.value((c.out("stackGain") * q * 50 * 1000) / 1e-9, "mV", 2)}, enough for a fast amplifier.`,
      `Only photons whose electron lands in an open channel count: ${c.output("detectionEfficiency")}. The gain stays below the ${c.value(c.out("spaceChargeLimit"), "")} at which the charge in one channel blocks itself.`,
    ];
  },
  check(c) {
    const yieldNow = 0.2 * Math.sqrt(900 / c.out("wallStrikes"));
    return {
      text:
        `Between two hits an electron gains ${c.value(900 / c.out("wallStrikes"), "eV")}, which frees 0.2 × √${c.value(900 / c.out("wallStrikes"), "")} = ${c.value(yieldNow, "")} electrons. ` +
        `Raised to the number of hits, that is ${c.value(yieldNow ** c.out("wallStrikes"), "")}.`,
      pass: Math.abs(yieldNow / c.out("yieldPerStrike") - 1) < 1e-3 && Math.abs(yieldNow ** c.out("wallStrikes") / c.out("plateGain") - 1) < 0.01 && c.out("stackGain") < c.out("spaceChargeLimit"),
    };
  },
});
