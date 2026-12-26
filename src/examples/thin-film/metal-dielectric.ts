import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/metal-dielectric",
  title: "A protective layer that doesn't cost light",
  scenario:
    "An aluminium mirror (n = 0.96, k = 6.7 in green light) is quickly scratched. A glass-like layer with n = 1.45 is to protect it. " +
    "At which thickness does the layer leave the reflection at 550 nm unchanged?",
  inputs: { nMetal: 0.96, kMetal: 6.7, dMetal: 100, nDielectric: 1.45, dDielectric: 189.7 },
  results: ["absorptance", "intensityDepth"],
  steps(c) {
    return [
      `Light gets only a few nanometres into aluminium. After ${c.output("intensityDepth")} it has dropped to 37 %, so 100 nm of metal are opaque.`,
      `A layer half a wavelength thick, λ/(2n) = ${c.value(550 / 2.9, "nm")}, has no effect at that wavelength. The light reflected from its front and back stays in step with the rest.`,
      `The mirror then absorbs ${c.value(100 * c.out("absorptance"), "%")}, just as without the layer. A quarter wave would be the worst choice.`,
      "The rule holds at 550 nm. Blue and red light see a different fraction of a wave and lose somewhat more. The values of n and k also change with colour, so they have to be those for the wavelength in use.",
    ];
  },
  check(c) {
    const A = (4 * 0.96) / ((0.96 + 1) ** 2 + 6.7 ** 2);
    return {
      text: `Bare aluminium absorbs 4n/((n + 1)² + k²) = ${c.value(100 * A, "%")}. With the half-wave layer the full calculation gives the same.`,
      pass: Math.abs(A / c.out("absorptance") - 1) < 1e-3,
    };
  },
});
