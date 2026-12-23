import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-bundle",
  title: "Round-to-line bundle for a spectrometer",
  scenario:
    "A bundle of 19 fibres collects light from a lamp. Each fibre has a 200 µm core, a 220 µm cladding and an NA of 0.22. The lamp end is round; " +
    "at the spectrometer the same fibres stand in a line along the slit. How much of the light on the round end is collected?",
  inputs: { fiberCount: 19, fiberCoreDia: 200, fiberCladDia: 220 },
  results: ["D", "coreFill", "packingLoss", "etendue"],
  steps(c) {
    return [
      `Nineteen fibres fill two complete rings around a central one, a round end ${c.output("D")} across.`,
      `The cores cover ${c.output("coreFill")} of that circle. The rest falls on cladding and gaps: a loss of ${c.output("packingLoss")} for an evenly lit end.`,
      `The bundle accepts an étendue of ${c.output("etendue")}, 19 times that of a single fibre.`,
      `In a line the fibres are ${c.value(19 * 0.22, "mm")} tall. A 200 µm slit then passes every core, where a single fibre with the same area would lose most of its light.`,
    ];
  },
  check(c) {
    const fill = (100 * 19 * 200 ** 2) / 1100 ** 2;
    const single = 200 * Math.sqrt(19);
    return {
      text:
        `Rings of 6 and 12 around one fibre make 19, five across: 5 × 0.22 = ${c.value(5 * 0.22, "mm")}. The core share is 19 × 200²/1100² = ${c.value(fill, "%")}. ` +
        `One core with the same area would be ${c.value(single, "µm")} wide, over four times the slit.`,
      pass: Math.abs(c.out("D") - 1.1) < 1e-9 && Math.abs(fill / c.out("coreFill") - 1) < 1e-6 && c.out("fullCount") === 19 && single > 800,
    };
  },
});
