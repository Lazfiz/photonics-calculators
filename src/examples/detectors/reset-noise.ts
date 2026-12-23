import { defineExample } from "../types";
import { k_B } from "../../physics/constants";

export default defineExample({
  href: "/detectors/reset-noise",
  title: "Reset noise of a small CMOS pixel",
  scenario:
    "The sense node of a CMOS pixel has a capacitance of 1.6 fF. Each reset leaves a slightly different charge on it. Is that " +
    "noise small enough to ignore next to 2 e⁻ of amplifier noise at 300 K?",
  inputs: { capacitance: 1.6e-15, temperature: 300 },
  results: ["noiseElectrons", "noiseV", "conversionGain"],
  steps(c) {
    return [
      `One electron changes the node by q/C = ${c.output("conversionGain")}.`,
      `The reset switch leaves √(k_BT/C) = ${c.output("noiseV")} rms on it, which is ${c.output("noiseElectrons")} rms.`,
      `That is ${c.value(c.out("noiseElectrons") / 2, "", 2)} times the amplifier noise, so it cannot be ignored.`,
      "The usual cure is to read the node just after the reset and again after the charge transfer, and to subtract. Cooling helps " +
        "little, because the noise falls only as √T.",
    ];
  },
  check(c) {
    const energy = 0.5 * (c.inputs.capacitance as number) * (c.out("noiseV") * 1e-3) ** 2;
    const thermal = 0.5 * k_B * (c.inputs.temperature as number);
    return {
      text:
        `The mean energy of the noise on the capacitor, ½CV², is ${c.value(energy, "J")}. Heat gives every such store ½k_BT = ` +
        `${c.value(thermal, "J")}.`,
      pass: Math.abs(energy / thermal - 1) < 1e-6,
    };
  },
});
