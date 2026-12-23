import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

/** The Earth turns once in a sidereal day, 23 h 56 min 4.1 s. */
const SIDEREAL_DAY = 86164.1;

export default defineExample({
  href: "/fiber-optics/fiber-gyroscope",
  title: "Can an 80 mm fibre coil find north?",
  scenario:
    "A fibre gyroscope has 1 km of fibre on an 80 mm coil and a 5 mW source at 1550 nm. The light loses 20 dB on its way to the " +
    "detector, which has a quantum efficiency of 0.8. To find north it has to measure the rotation of the Earth.",
  inputs: { coilDiameter: 80, fiberLength: 1000, wavelength: 1550, sourcePower: 5, losses: 20, qe: 0.8 },
  results: ["scaleFactor", "phaseEarth", "rateNoise", "arw"],
  steps(c) {
    const earth = (360 / SIDEREAL_DAY) * 3600;
    return [
      `The two directions pick up a phase difference of 2πLD/(λc) = ${c.output("scaleFactor")} per unit of rotation rate.`,
      `The whole rotation of the Earth, ${c.value(earth, "°/h")}, gives only ${c.value(c.out("phaseEarth") * 1e6, "µrad")}, and that with the axis at the pole.`,
      `The detector receives ${c.value(c.out("detectedPower") * 1e3, "µW")}. Its shot noise is ${c.output("phaseNoise")}, equal to a rate of ${c.output("rateNoise")}.`,
      `One second of averaging therefore resolves about ${c.value(c.out("rateNoise") / Math.SQRT2 / earth, "", 2)} of the Earth's rate, enough to find north. ` +
        "This is the noise floor: source noise, temperature gradients in the coil and bias drift come on top.",
    ];
  },
  check(c) {
    const D = 0.08, turns = 1000 / (Math.PI * D);
    const area = turns * Math.PI * (D / 2) ** 2;
    const phase = (8 * Math.PI * area * ((2 * Math.PI) / SIDEREAL_DAY)) / (1.55e-6 * c0);
    return {
      text:
        `Sagnac's own form uses the enclosed area. The ${c.value(turns, "")} turns enclose ${c.value(area, "m²")}, and 8πAΩ/(λc) with one ` +
        `turn per sidereal day gives ${c.value(phase * 1e6, "µrad")}.`,
      pass: Math.abs(phase / c.out("phaseEarth") - 1) < 1e-4 && Math.abs(turns / c.out("turns") - 1) < 1e-9,
    };
  },
});
