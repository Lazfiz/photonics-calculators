import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/frap",
  title: "How fast a membrane protein moves",
  scenario:
    "A disk of 1.5 µm radius is bleached in a cell membrane that carries a fluorescent protein. The brightness drops to 20 % and recovers halfway within 6 s. " +
    "In the end 80 % of the molecules turn out to be mobile. How fast do they diffuse?",
  inputs: { w0: 1.5, tauHalf: 6, mobileFrac: 0.8, postBleach: 0.2 },
  results: ["diffusionCoefficient", "diffusionTime", "plateau", "immobile"],
  steps(c) {
    return [
      `For a uniformly bleached disk the diffusion coefficient follows from the radius and the half-time: ${c.output("diffusionCoefficient")}.`,
      `The brightness levels off at ${c.output("plateau")} of its first value. The missing part belongs to the ${c.output("immobile")} of the molecules that stay in place.`,
      "The bleaching itself must be much shorter than 6 s. Otherwise molecules move during it, and the result comes out too small.",
      "Twice the radius should take four times as long. If it does not, binding rather than diffusion sets the pace.",
    ];
  },
  check(c) {
    const D = (0.224 * 1.5 ** 2) / 6;
    const plateau = 0.2 + 0.8 * 0.8;
    const spread = Math.sqrt(4 * c.out("diffusionCoefficient") * 6);
    return {
      text:
        `Soumpasis's rule 0.224 w²/τ½ gives ${c.value(D, "µm²/s")}. In 6 s a molecule moves √(4Dt) = ${c.value(spread, "µm")}, about the radius of the disk. ` +
        `The plateau is 0.2 + 0.8 × (1 − 0.2) = ${c.value(plateau, "")}.`,
      pass: Math.abs(D / c.out("diffusionCoefficient") - 1) < 0.005 && Math.abs(plateau - c.out("plateau")) < 1e-9 && Math.abs(spread / 1.5 - 1) < 0.1,
    };
  },
});
