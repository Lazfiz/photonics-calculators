import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/flicker-noise",
  title: "1/f noise in a slow photocurrent measurement",
  scenario:
    "A photodiode carries 1 µA of photocurrent, and the measurement integrates from 0.1 Hz to 100 Hz. The device's " +
    "flicker coefficient is K_f = 3 × 10⁻¹⁰, with noise power growing as the square of the current. Which noise " +
    "dominates?",
  inputs: { kf: 3e-10, current: 0.000001, alpha: 2, fLow: 0.1, fHigh: 100 },
  results: ["flickerRms", "shotRms", "totalRms", "cornerFreq"],
  steps(c) {
    return [
      `Shot noise is white: √(2q × 1 µA × B) = ${c.output("shotRms")} in this band.`,
      "The 1/f noise has the same power in every decade, and the band spans three of them: " +
        `${c.output("flickerRms")} rms.`,
      `The two cross at ${c.output("cornerFreq")}. The whole band lies below it, so flicker noise dominates and the ` +
        `total is ${c.output("totalRms")}. Chopping the light above the corner frequency would remove most of it.`,
    ];
  },
  check(c) {
    const i = c.inputs.current as number;
    const kf = c.inputs.kf as number;
    const fl = c.inputs.fLow as number, fh = c.inputs.fHigh as number;
    const flick = Math.sqrt(kf * i * i * Math.log(fh / fl));
    const corner = (kf * i * i) / (2 * q * i);
    return {
      text:
        `√(K_f i² ln(f_high/f_low)) = √(3 × 10⁻¹⁰ × (1 µA)² × ln 1000) = ${c.value(flick, "A")}, and the corner ` +
        `K_f i/(2q) = ${c.value(corner, "Hz")}.`,
      pass: Math.abs(flick / c.out("flickerRms") - 1) < 1e-6 && Math.abs(corner / c.out("cornerFreq") - 1) < 1e-6,
    };
  },
});
