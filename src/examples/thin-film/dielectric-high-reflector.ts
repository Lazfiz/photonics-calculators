import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/dielectric-high-reflector",
  title: "A tantala and silica mirror that passes 16 ppm",
  scenario:
    "A mirror for a long 1064 nm interferometer is made of quarter-wave layers of tantala (n = 2.0293) and silica " +
    "(n = 1.4523) on fused silica. The design is the 36-layer reference in Agresti et al. (Proc. SPIE 6286, 628608, 2006), and the " +
    "indices follow from the thicknesses printed there. Its half-wave silica cap does nothing at 1064 nm and is left out.",
  inputs: { outer: "high", nH: 2.0293, nL: 1.4523, nSub: 1.4523, nInc: 1, designWl: 1064, pairs: 17 },
  results: [["reflectance", 7], ["layerCount", 1], "bandWidth"],
  steps(c) {
    const ppm = (100 - c.out("reflectance")) * 1e4;
    return [
      `17 pairs and one more high-index layer make ${c.output("layerCount", 1)} layers.`,
      `At 1064 nm they reflect ${c.output("reflectance", 7)}, so ${c.value(ppm, "ppm")} of the light passes.`,
      `Each pair cuts the transmission (n_H/n_L)² = ${c.value((2.0293 / 1.4523) ** 2, "")} times. The two indices are ` +
        "close, so it takes many pairs; the materials are chosen for their low mechanical and optical losses.",
      `The mirror reflects more than half the light over ${c.output("bandWidth")}, from ${c.output("bandShort")} to ` +
        `${c.output("bandLong", 4)}.`,
    ];
  },
  check(c) {
    const ppm = (100 - c.out("reflectance")) * 1e4;
    const nH = c.inputs.nH as number, nL = c.inputs.nL as number;
    const estimate = (4 / (((nH / nL) ** 34 * nH * nH) / nL)) * 1e6;
    return {
      text:
        `The paper prints a transmission of 16.20 ppm; the page gives ${c.value(ppm, "ppm", 4)}. For a strong mirror T ≈ 4 n_L/(n_H² ` +
        `(n_H/n_L)³⁴) = ${c.value(estimate, "ppm", 4)}.`,
      pass: Math.abs(ppm - 16.2) < 0.02 && Math.abs(ppm / estimate - 1) < 1e-3,
    };
  },
});
