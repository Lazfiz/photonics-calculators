import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/beam-expander",
  title: "Does a 4× beam expander make a 10 W laser safer?",
  scenario:
    "A continuous 10 W laser at 532 nm leaves its housing with a 3 mm beam. A 4× expander behind it lowers the irradiance on the mirrors. " +
    "Someone suggests that this also reduces the hazard to the eye. Does it?",
  inputs: { power: 10, beamDia: 3, expansion: 4 },
  results: ["outputDiameter", "irradianceIn", "irradianceOut", "divergenceFactor"],
  steps(c) {
    return [
      `The beam grows to ${c.output("outputDiameter")}, and its mean irradiance falls ${c.output("reduction")} times to ${c.output("irradianceOut")}. That is a gain for the mirrors.`,
      "For the eye it is not. A pupil of 7 mm still lets several watts through, and the limit for a blink of 0.25 s is about 1 mW.",
      `The expanded beam also spreads only ${c.output("divergenceFactor")} times as fast. Far away it is narrower than the original beam, so the hazard reaches farther.`,
      "The result is a mean irradiance and says nothing about exposure limits. Eyewear and enclosure stay as they were.",
    ];
  },
  check(c) {
    const pupil = 10 * (1 - Math.exp((-2 * 49) / 144));
    const limit = 18 * 0.25 ** 0.75 / 0.25;
    return {
      text:
        `A Gaussian beam 12 mm wide sends ${c.value(pupil, "W")} through 7 mm. The limit for 0.25 s is ${c.value(limit, "W/m²")} (ICNIRP 2013), or ${c.value(limit * Math.PI * 0.0035 ** 2 * 1000, "mW")} through the same opening: ` +
        `${c.value(pupil / (limit * Math.PI * 0.0035 ** 2), "", 2)} times less.`,
      pass: pupil > 1 && Math.abs(limit * Math.PI * 0.0035 ** 2 * 1000 - 0.98) < 0.01 && Math.abs((4 * 10) / (Math.PI * 1.2 ** 2) / c.out("irradianceOut") - 1) < 1e-6,
    };
  },
});
