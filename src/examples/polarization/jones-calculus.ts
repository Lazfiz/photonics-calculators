import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/jones-calculus",
  title: "Two quarter-wave plates make a half-wave plate",
  scenario:
    "Horizontally polarized light passes a polarizer at 45°, then two quarter-wave plates with their fast axes both " +
    "horizontal. With no half-wave plate in the drawer, does the stack flip the polarization like one?",
  inputs: { input: "linear-h", element1: "polarizer-45", element2: "qwp-fast-h", element3: "qwp-fast-h" },
  results: ["transmission", "psi"],
  steps(c) {
    return [
      "The polarizer projects the horizontal field onto 45°: by Malus's law, cos² 45° of the power passes.",
      "Each quarter-wave plate delays the vertical component by 90°. Two of them delay it by 180°, the Jones matrix of " +
        "a half-wave plate with its fast axis horizontal.",
      `The stack passes ${c.output("transmission")} of the input power, linearly polarized at ψ = ${c.output("psi")}: ` +
        "the 45° light is mirrored about the fast axis, as a half-wave plate would do it.",
    ];
  },
  check(c) {
    const malus = Math.cos(Math.PI / 4) ** 2;
    return {
      text: `cos² 45° = ${c.value(malus, "", 3)}, and a half-wave plate with its fast axis at 0° turns 45° into 2 × 0° − 45° = −45°.`,
      pass: Math.abs(malus - c.out("transmission")) < 1e-9 && Math.abs(c.out("psi") + 45) < 1e-9,
    };
  },
});
