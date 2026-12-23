import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/beamsplitter",
  title: "A 50:50 splitter coating for 633 nm",
  scenario:
    "An interferometer for 633 nm needs a coating that reflects half the light at normal incidence. The coater has TiO₂ " +
    "(n = 2.35) and SiO₂ (n = 1.46) for a BK7 substrate (n = 1.515).",
  inputs: { nH: 2.35, nL: 1.46, nSub: 1.515, nInc: 1, designWl: 633, targetR: 50 },
  results: ["stackH", "stackHLH", "thinnedFraction", "thinnedThickness"],
  steps(c) {
    return [
      `A single quarter-wave layer would need an index of ${c.output("singleLayerIndex")}, higher than TiO₂ offers.`,
      `One TiO₂ layer reflects ${c.output("stackH")} and TiO₂–SiO₂–TiO₂ reflects ${c.output("stackHLH")}. The target lies ` +
        "between them.",
      `Thinning the SiO₂ layer to ${c.output("thinnedFraction")} of a quarter wave, ${c.output("thinnedThickness")}, brings ` +
        "three layers to 50 %.",
      "At 45° the two polarizations would split differently, so this design is for normal incidence only.",
    ];
  },
  check(c) {
    const nH = c.inputs.nH as number, nL = c.inputs.nL as number, nSub = c.inputs.nSub as number;
    const R = 100 * stackReflectance([[nH, 1], [nL, c.out("thinnedFraction")], [nH, 1]], nSub);
    const physical = (c.out("thinnedFraction") * (c.inputs.designWl as number)) / (4 * nL);
    return {
      text:
        `Carrying the admittance through the three layers from the glass outwards, with the middle one ${c.value(physical, "nm")} thick, ` +
        `gives R = ${c.value(R, "%", 4)}.`,
      pass: Math.abs(R - 50) < 1e-3 && Math.abs(physical / c.out("thinnedThickness") - 1) < 1e-9,
    };
  },
});
