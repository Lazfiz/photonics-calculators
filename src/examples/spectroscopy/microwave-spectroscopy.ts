import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/microwave-spectroscopy",
  title: "Where the ¹³CO line lies at 110 GHz",
  scenario:
    "Carbon monoxide with the heavier carbon isotope ¹³C has the same bond length as ordinary CO but turns more slowly. A receiver is to be tuned to its lowest rotational line. " +
    "The vibration and distortion constants are scaled from those of ¹²CO by the reduced mass.",
  inputs: { m1: 13.00335484, alphaE: 490.45, distortion: 0.1677 },
  results: ["rotationalConstantBv", ["line10Frequency", 5], ["mostPopulatedJ", 1], ["strongestFrequency", 4]],
  steps(c) {
    return [
      `The masses and the bond length give a moment of inertia of ${c.output("momentOfInertia")}, and h/8π²I with the correction for vibration is ${c.output("rotationalConstantBv")}.`,
      `The step from J = 0 to 1 takes 2B₀ − 4D = ${c.output("line10Frequency", 5)}.`,
      `At 300 K most molecules turn faster: J = ${c.value(c.out("mostPopulatedJ"), "", 1)} is the fullest level, and the strongest line lies at ${c.value(c.out("strongestFrequency") / 1000, "THz")}.`,
      "In interstellar clouds near 10 K only the lowest few levels are filled, and radio astronomers map the gas with this line.",
    ];
  },
  check(c) {
    const reduced = (m: number) => (m * 15.994914619) / (m + 15.994914619);
    const ratio = reduced(12) / reduced(13.00335484);
    const scaled = 115.2712 * ratio;
    return {
      text:
        `The JPL catalogue puts the same line of ¹²CO at 115.2712 GHz. The frequency goes as 1/μ, and the reduced masses have a ratio of ${c.value(ratio, "", 4)}: ` +
        `${c.value(scaled, "GHz", 5)}. The small difference is the vibration, which does not scale quite the same way.`,
      pass: Math.abs(scaled / c.out("line10Frequency") - 1) < 5e-4,
    };
  },
});
