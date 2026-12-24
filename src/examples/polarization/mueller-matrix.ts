import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/mueller-matrix",
  title: "A third polarizer that lets light through again",
  scenario:
    "Two crossed polarizers block a lamp beam of 8 mW. A third one is placed between them, at 45°. " +
    "The lamp is unpolarized and the polarizers are ideal. How much light comes out?",
  inputs: { element1: "h-polarizer", element2: "45-polarizer", element3: "v-polarizer", s0: 8, s1: 0 },
  results: ["out0", "out1", "dop"],
  steps(c) {
    return [
      "The first polarizer passes half of the unpolarized light, 4 mW, and leaves it horizontal.",
      "The second one stands at 45° to that. It passes cos² 45°, or half, and turns the polarization to 45°.",
      `The third is again at 45° to the light that reaches it. ${c.value(c.out("out0"), "mW")} comes out, where two crossed polarizers alone give nothing.`,
      `The light leaves fully polarized (${c.output("dop")}), and S₁ = ${c.output("out1")} means vertical.`,
    ];
  },
  check(c) {
    const ten = 4 * Math.cos(Math.PI / 20) ** 20;
    return {
      text:
        `Malus's law gives 8 mW × ½ × ½ × ½ = ${c.value(8 / 8, "mW")}. Turning in smaller steps passes more: with ten polarizers after the first, each 9° further, it would be ${c.value(ten, "mW")} of the possible 4 mW.`,
      pass: Math.abs(c.out("out0") - 1) < 1e-9 && ten < 4,
    };
  },
});
