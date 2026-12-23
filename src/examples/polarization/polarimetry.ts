import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polarimetry",
  title: "Six power readings turned into a polarization state",
  scenario:
    "A power meter behind a polarizer reads 2.0 mW horizontal, 0.5 mW vertical, 0.8 mW at +45° and 1.7 mW at −45°. Behind a circular polarizer it reads 1.95 mW right-handed and " +
    "0.55 mW left-handed. The differences are the Stokes parameters. How strongly polarized is the beam, and what does an analyzer at 30° pass?",
  inputs: { s0: 2.5, s1: 1.5, s2: -0.9, s3: 1.4, analyzerAngleDeg: 30 },
  results: ["dop", "psi", "chi", "transmitted"],
  steps(c) {
    return [
      "Each pair of readings adds up to 2.5 mW, so the readings agree. Their differences give S₁ = 1.5, S₂ = −0.9 and S₃ = 1.4 mW.",
      `The degree of polarization √(S₁² + S₂² + S₃²)/S₀ is ${c.output("dop")}. The rest of the light is unpolarized.`,
      `The polarized part is an ellipse turned to ${c.output("psi")}, with an ellipticity angle of ${c.output("chi")}.`,
      `An analyzer at 30° passes ½(S₀ + S₁ cos 60° + S₂ sin 60°) = ${c.value(c.out("transmitted"), "mW")}.`,
    ];
  },
  check(c) {
    const linear = Math.hypot(1.5, 0.9);
    const psi = (c.out("psi") * Math.PI) / 180;
    const malus = (2.5 - linear) / 2 + linear * Math.cos(Math.PI / 6 - psi) ** 2;
    return {
      text:
        `A turning analyzer swings between ${c.value((2.5 - linear) / 2, "mW")} and ${c.value((2.5 + linear) / 2, "mW")}. The maximum is at ${c.output("psi")}; Malus's law from there ` +
        `to 30° gives ${c.value(malus, "mW")}. Every reading in the scenario lies in that range.`,
      pass: Math.abs(malus / c.out("transmitted") - 1) < 1e-6 && (2.5 - linear) / 2 < 0.5 && (2.5 + linear) / 2 > 2,
    };
  },
});
