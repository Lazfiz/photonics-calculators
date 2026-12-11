import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/optical-power",
  title: "Refraction of a 25 mm eye and its spectacle lens",
  scenario:
    "A schematic eye has a 43.05 D cornea, a 19.11 D crystalline lens 5.73 mm behind it and n = 1.336 inside, but an " +
    "axial length of 25.0 mm. The optometrist wants the refraction, the spectacle lens at a 12 mm vertex distance, and " +
    "that lens's power from its focal length.",
  inputs: {
    focalLengthMm: -566, corneaPower: 43.05, lensPower: 19.11, separationMm: 5.73, n: 1.336, axialLengthMm: 25, vertexMm: 12,
  },
  results: ["eyePower", "emmetropicLength", "refraction", "spectacle"],
  steps(c) {
    return [
      `The two elements combine as φ = φ₁ + φ₂ − (t/n)φ₁φ₂ = ${c.output("eyePower")}.`,
      `The rear focal point lies ${c.output("emmetropicLength")} behind the cornea: an eye of that length would be ` +
        `emmetropic. At ${c.input("axialLengthMm")} the eye is too long, so it is myopic.`,
      `The refraction at the cornea, the contact-lens correction, is ${c.output("refraction")}. At the ` +
        `${c.input("vertexMm")} vertex distance the spectacle lens needs ${c.output("spectacle")}.`,
      `A lens of focal length ${c.input("focalLengthMm")} has P = 1/f = ${c.output("power")}, close to that correction.`,
    ];
  },
  check(c) {
    const K = c.out("refraction");
    const d = (c.inputs.vertexMm as number) / 1000;
    const spectacle = K / (1 + d * K);
    return {
      text:
        `Moving the correction 12 mm forward: K/(1 + dK) = ${c.output("refraction")}/(1 + 0.012 m × ${c.output("refraction")}) = ` +
        `${c.value(spectacle, "D")}. A minus lens gets stronger as it moves away from the eye.`,
      pass: Math.abs(spectacle / c.out("spectacle") - 1) < 1e-9 && K < 0 && Math.abs(spectacle) > Math.abs(K) &&
        Math.abs(c.out("power") - spectacle) < 0.01,
    };
  },
});
