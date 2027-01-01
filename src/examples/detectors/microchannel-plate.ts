import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/microchannel-plate",
  title: "Two microchannel plates for single photons",
  scenario:
    "An image intensifier for single photons uses two microchannel plates. The channels are 10 µm wide and 0.46 mm long, with 850 V on each plate. The photocathode converts 25 % of the photons. " +
    "How large is the pulse of one photon?",
  inputs: { numPlates: 2, channelDiameter: 10, channelLength: 0.46, appliedVoltage: 850 },
  results: ["plateGain", "stackGain", "stageGain", "stages", "detectionEfficiency"],
  steps(c) {
    // The gain is a mean over all electrons that arrive, so one that lands in a channel makes 1/OAR times as much.
    const pulse = c.out("stackGain") / (c.out("detectionEfficiency") / 25);
    return [
      `The channels are ${c.output("ldRatio", 2)} times as long as wide and act as ${c.output("stages")} stages. Each stage turns one electron into ${c.output("stageGain")}.`,
      `One plate multiplies by ${c.output("plateGain")}, two by ${c.output("stackGain")}. This is the mean over all electrons, those that land between the channels included.`,
      `Only photons whose electron lands in an open channel count: ${c.output("detectionEfficiency")}. Each of these makes ${c.value(pulse, "")} electrons, or ${c.value(pulse * q * 1e15, "fC")}. Within 1 ns into 50 Ω this is ${c.value((pulse * q * 50 * 1000) / 1e-9, "mV", 2)}, enough for a fast amplifier.`,
      `The gain stays below the ${c.value(c.out("spaceChargeLimit"), "")} at which the charge in one channel blocks itself. Plates differ by up to ten times, so measure the gain of yours and adjust the voltage.`,
    ];
  },
  check(c) {
    const perStage = 850 / c.out("stages");
    const ratio = perStage / 29.4;
    const first = 0.6 * (150 / 29.4) ** 0.75;
    const later = ratio ** (0.75 * (c.out("stages") - 1));
    return {
      text:
        `A stage takes ${c.value(perStage, "V")}, which is ${c.value(ratio, "")} times the 29.4 V at which one electron frees one. ` +
        `To the power 0.75, over the ${c.value(c.out("stages") - 1, "")} stages after the first, that is ${c.value(later, "")}. The first stage gives ${c.value(first, "")}, so a plate gives ${c.value(first * later, "")}.`,
      pass: Math.abs((first * later) / c.out("plateGain") - 1) < 0.01 && c.out("stackGain") < c.out("spaceChargeLimit"),
    };
  },
});
