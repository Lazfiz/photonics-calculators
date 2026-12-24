import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/saturation",
  title: "What a 12-bit industrial camera can span",
  scenario:
    "An inspection camera has a full well of 10 500 e⁻, 2.5 e⁻ read noise and a 12-bit output. One image shows bright metal and dark gaps. " +
    "How far apart may they be, and does the output limit it?",
  inputs: { fullWellCapacity: 10500, readNoise: 2.5, bitDepth: 12 },
  results: ["dynamicRangeAdc", "dynamicRange", "electronsPerDn", "snrSatDb"],
  steps(c) {
    return [
      `Read noise alone allows ${c.output("dynamicRange")}, a ratio of ${c.value(10500 / 2.5, "")} to 1.`,
      `One output step is worth ${c.output("electronsPerDn")}. Rounding to such steps raises the noise floor from 2.5 to ${c.output("noiseFloor")}.`,
      `The usable range is ${c.output("dynamicRangeAdc")}, only ${c.value(c.out("dynamicRange") - c.out("dynamicRangeAdc"), "dB", 2)} less. Twelve bits are enough here: 14 bits could win back no more than that.`,
      `The brightest areas reach ${c.output("snrSatDb")}. There the shot noise of the light sets the limit and only a larger full well helps.`,
    ];
  },
  check(c) {
    const step = 10500 / 4095, floor = Math.hypot(2.5, step / Math.sqrt(12)), bits = Math.log2(10500 / floor);
    return {
      text:
        `By hand, √(2.5² + ${c.value(step, "")}²/12) = ${c.value(floor, "e⁻")}, and the range is log₂(10 500/${c.value(floor, "")}) = ${c.value(bits, "bits", 4)}, just under the 12 bits of the output. ` +
        `In the brightest areas the ratio cannot exceed √10 500, which is ${c.value(20 * Math.log10(Math.sqrt(10500)), "dB")}.`,
      pass: bits < 12 && Math.abs(20 * Math.log10(10500 / floor) - c.out("dynamicRangeAdc")) < 1e-6 && c.out("snrSatDb") <= 20 * Math.log10(Math.sqrt(10500)),
    };
  },
});
