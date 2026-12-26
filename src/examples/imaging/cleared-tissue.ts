import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/cleared-tissue",
  title: "Three millimetres into a cleared brain",
  scenario:
    "A cleared mouse brain in a medium of index 1.56 is imaged at 561 nm. The objective has NA 0.6 and is made for index 1.52. " +
    "How much light still travels straight at 3 mm depth, and where does the focus land?",
  inputs: { na: 0.6, wavelength: 561, nMedium: 1.56, nImm: 1.52, tissueThickness: 3000, muA: 0.02, muS: 0.6 },
  results: ["ballistic", "lateral", "axial", "paraxialShift", "marginalShift"],
  steps(c) {
    const near = 3000 * (c.out("paraxialShift") - 1), edge = 3000 * (c.out("marginalShift") - 1);
    return [
      `After 3 mm, ${c.output("ballistic")} of the light has been neither scattered nor absorbed. It forms the image. The scattered rest adds a background.`,
      `The indices don't match, so the focus lies ${c.value(near, "µm")} deeper than the stage says. Depths in the stack have to be stretched by the factor ${c.value(c.out("paraxialShift"), "", 4)}.`,
      `Rays at the edge of the lens focus ${c.value(edge - near, "µm")} deeper still. This is more than the depth resolution of ${c.output("axial")}, so the image blurs at this depth.`,
      "A correction collar, or a medium matched to the objective, removes the blur. The resolution values hold only for the matched case.",
    ];
  },
  check(c) {
    const depth = 3 * (0.6 + 0.02);
    return {
      text:
        `3 mm at 0.62 per mm is an optical depth of ${c.value(depth, "")}, and e^(−1.86) = ${c.value(100 * Math.exp(-depth), "%")}. ` +
        `The edge rays bend from sin θ = 0.6/1.52 to 0.6/1.56. The ratio of the tangents gives a focal factor of ${c.value(Math.tan(Math.asin(0.6 / 1.52)) / Math.tan(Math.asin(0.6 / 1.56)), "", 4)}.`,
      pass: Math.abs((100 * Math.exp(-depth)) / c.out("ballistic") - 1) < 1e-6 && Math.abs(Math.tan(Math.asin(0.6 / 1.52)) / Math.tan(Math.asin(0.6 / 1.56)) / c.out("marginalShift") - 1) < 1e-6,
    };
  },
});
