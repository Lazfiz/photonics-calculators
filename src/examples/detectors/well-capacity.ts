import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/well-capacity",
  title: "Dynamic range of a 3.45 µm camera pixel",
  scenario:
    "A machine-vision sensor has pixels of 3.45 µm that hold 10 000 electrons and add 1.5 e⁻ of read noise. The sense node swings by 1 V. " +
    "Is a 12-bit converter enough, and how faint a signal shows up?",
  inputs: { wellCapacity: 10000, readNoise: 1.5, pixelSize: 3.45, voltageSwing: 1 },
  results: ["dynamicRange", "usableBits", "conversionGain", "minDetectable"],
  steps(c) {
    return [
      `Full well over read noise is ${c.value(10000 / 1.5, "", 2)} to 1, a dynamic range of ${c.output("dynamicRange")}.`,
      `That is ${c.output("usableBits")}. A 12-bit converter gives away the last part of it; in dim scenes a higher analogue gain gets it back.`,
      `A swing of 1 V for a full well means ${c.output("capacitance")} at the sense node and ${c.output("conversionGain")}. The read noise appears there as ${c.output("senseNodeNoise")}.`,
      `A signal has to reach ${c.output("minDetectable")} to stand three times above its noise. Most of that noise is the shot noise of the light itself.`,
    ];
  },
  check(c) {
    const S = c.out("minDetectable");
    const step = q / (c.out("capacitance") * 1e-15);
    return {
      text:
        `${c.value(S, "e⁻")} have a noise of √(S + 1.5²) = ${c.value(Math.sqrt(S + 2.25), "e⁻")}, a third of the signal. One electron on ` +
        `${c.output("capacitance")} is ${c.value(step * 1e6, "µV")}, and 10 000 of them make ${c.value(step * 1e4, "V")}.`,
      pass: Math.abs(S / Math.sqrt(S + 2.25) - 3) < 1e-6 && Math.abs(step * 1e4 - 1) < 1e-6 && c.out("usableBits") > 12,
    };
  },
});
