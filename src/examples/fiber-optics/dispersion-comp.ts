import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/dispersion-comp",
  title: "How much compensating fibre for 40 km?",
  scenario:
    "A 10 Gb/s channel at 1560 nm runs over 40 km of standard fibre. Its pulses arrive too wide. A coil of compensating fibre with −100 ps/(nm·km) is to repair that. " +
    "How long must it be?",
  inputs: { fiberLength: 40, bitRate: 10, bwNm: 0.01, compDispersion: -100, channelWavelength: 1560 },
  results: ["accumulatedDispersion", "penaltyUncompensated", "dcfLength", "residualDispersion", "penaltyCompensated"],
  steps(c) {
    return [
      `Over 40 km the channel collects ${c.output("accumulatedDispersion")}. Without help it could carry only ${c.output("bitRateLimit")}, and the penalty is ${c.output("penaltyUncompensated")}.`,
      `The coil needs ${c.output("dcfLength")} to cancel the dispersion at 1550 nm.`,
      `At 1560 nm, ${c.output("residualDispersion")} are left, because the coil corrects only ${c.output("slopeCompensation")} of the slope. The penalty falls to ${c.output("penaltyCompensated")}.`,
      "The coil has losses of its own, which are not included here. An amplifier usually has to make up for them.",
    ];
  },
  check(c) {
    const coil = (17 * 40) / 100;
    const slope = 0.058 * 40 - 0.2 * coil;
    return {
      text:
        `17 × 40 = ${c.value(17 * 40, "ps/nm")} at 1550 nm, and 100 ps/nm per kilometre of coil give ${c.value(coil, "km")}. ` +
        `The slopes leave 0.058 × 40 − 0.2 × 6.8 = ${c.value(slope, "ps/nm²")}, which makes ${c.value(10 * slope, "ps/nm")} at a distance of 10 nm.`,
      pass: Math.abs(coil / c.out("dcfLength") - 1) < 1e-9 && Math.abs((10 * slope) / c.out("residualDispersion") - 1) < 1e-6,
    };
  },
});
