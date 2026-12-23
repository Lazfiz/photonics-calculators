import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/dynamic-range",
  title: "Is 12 bit enough for a 10 500 e⁻ sensor?",
  scenario:
    "An industrial camera has a full well of 10 500 e⁻, a read noise of 2.3 e⁻ and a 12 bit converter. It exposes for 20 ms. " +
    "Does the converter waste any of the range of the sensor?",
  inputs: { fullWellCapacity: 10500, readNoise: 2.3, darkCurrent: 1, exposureTime: 20, bitDepth: 12 },
  results: ["dynamicRange", "stops", "electronsPerDn", "noiseFloor", "snrHalfWell"],
  steps(c) {
    return [
      `Twelve bits divide the full well into 4095 steps of ${c.output("electronsPerDn")}, about as large as the read noise.`,
      `Rounding to whole steps adds ${c.output("quantizationNoise")} of noise and lifts the floor to ${c.output("noiseFloor")}. The dark charge of ${c.value(c.out("darkCharge"), "e⁻")} does not matter.`,
      `The dynamic range is ${c.output("dynamicRange")}, or ${c.output("stops")}. Twelve bits just cover it.`,
      `In bright areas the light itself sets the limit: at half of the full well the signal-to-noise ratio is ${c.output("snrHalfWell")}, whatever the converter.`,
    ];
  },
  check(c) {
    const step = 10500 / 4095;
    const floor = Math.hypot(2.3, step / Math.sqrt(12), Math.sqrt(0.02));
    const without = 20 * Math.log10(10500 / Math.hypot(2.3, Math.sqrt(0.02)));
    return {
      text:
        `The rounding error of a step s is s/√12. With the read noise that makes ${c.value(floor, "e⁻")}, and 20 log(10 500/${c.value(floor, "")}) = ${c.value(20 * Math.log10(10500 / floor), "dB")}. ` +
        `A perfect converter would give ${c.value(without, "dB")}, only ${c.value(without - c.out("dynamicRange"), "dB", 2)} more.`,
      pass: Math.abs(floor / c.out("noiseFloor") - 1) < 1e-3 && without - c.out("dynamicRange") < 1,
    };
  },
});
