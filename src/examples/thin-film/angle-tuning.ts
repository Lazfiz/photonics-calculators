import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/angle-tuning",
  title: "A 1064 nm mirror used at 45°",
  scenario:
    "A 12-pair TiO₂/SiO₂ quarter-wave mirror was designed for 1064 nm at normal incidence. It is installed as a fold " +
    "mirror at 45°. Does 1064 nm still fall in its stop band?",
  inputs: { nH: 2.35, nL: 1.45, nSub: 1.52, nInc: 1, numPairs: 12, designWl: 1064 },
  results: [["peakReflectance", 6], "halfWidth", "centre30", "centre45"],
  steps(c) {
    return [
      `At normal incidence the ${c.output("totalLayers", 2)} layers reflect ${c.output("peakReflectance", 6)} at 1064 nm.`,
      "Tilted, each layer's phase thickness shrinks as cos θ inside it, so the stop band moves to shorter wavelengths: " +
        `its centre is at ${c.output("centre30")} at 30° and ${c.output("centre45")} at 45°.`,
      `The stop band's half-width is ${c.output("halfWidth")} in g = λ₀/λ. At 45° its long edge lies near ` +
        `${c.value(c.out("centre45") / (1 - c.out("halfWidth")), "nm")}, so 1064 nm is still well inside. ` +
        "For p-polarized light the band is narrower; check both polarizations at the edges.",
    ];
  },
  check(c) {
    const Y = ((c.inputs.nH as number) / (c.inputs.nL as number)) ** (2 * (c.inputs.numPairs as number)) * (c.inputs.nSub as number);
    const R = 100 * ((1 - Y) / (1 + Y)) ** 2;
    const longEdge45 = c.out("centre45") / (1 - c.out("halfWidth"));
    return {
      text:
        `Y = (2.35/1.45)²⁴ × 1.52 = ${c.value(Y, "", 4)} gives R = ${c.value(R, "%", 6)}. The 45° band reaches ` +
        `${c.value(longEdge45, "nm")}, beyond 1064 nm.`,
      pass: Math.abs(R / c.out("peakReflectance") - 1) < 1e-9 && c.out("centre45") < c.out("centre30") &&
        longEdge45 > (c.inputs.designWl as number),
    };
  },
});
