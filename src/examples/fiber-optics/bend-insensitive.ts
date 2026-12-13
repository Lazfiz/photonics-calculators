import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/bend-insensitive",
  title: "Why FTTH drop cable uses bend-insensitive fibre",
  scenario:
    "Fibre inside a building gets stapled around corners and coiled in small boxes, with bends down to 7.5 mm radius. " +
    "How much does one such turn cost at 1550 nm in standard single-mode fibre, and in a design with a 3.4 µm core " +
    "radius and NA 0.15?",
  inputs: { radius: 7.5, wavelength: 1550, designRadius: 3.4, designNA: 0.15, coreIndex: 1.4494, elastoOptic: 1 },
  results: ["smfLoss", "designLoss", "designCutoff", "designMfd1310"],
  steps(c) {
    return [
      `Standard fibre loses ${c.output("smfLoss")} per turn at a 7.5 mm radius: a few such bends end the link budget.`,
      `The design guides the mode more tightly (V = ${c.output("designV")} at 1550 nm) and loses only ` +
        `${c.output("designLoss")} per turn.`,
      `Its LP₁₁ cutoff is ${c.output("designCutoff")}, so it is single-mode above that, the whole C band included, and its ` +
        `mode-field diameter at 1310 nm is ${c.output("designMfd1310")}.`,
      `The smaller mode (standard fibre: ${c.output("smfMfd1550")} at 1550 nm) costs a little splice loss to standard ` +
        "fibre, which is the usual trade-off.",
    ];
  },
  check(c) {
    const a = c.inputs.designRadius as number;
    const NA = c.inputs.designNA as number;
    const V = (2 * Math.PI * a * NA) / ((c.inputs.wavelength as number) / 1000);
    const cutoff = (2 * Math.PI * a * NA) / 2.405 * 1000;
    return {
      text:
        `V = 2πa NA/λ = 2π × 3.4 µm × 0.15/1.55 µm = ${c.value(V, "", 4)}, and the cutoff where V = 2.405 is ` +
        `${c.value(cutoff, "nm")}. The design loses ${c.value(c.out("smfLoss") / c.out("designLoss"), "", 3)} times less per turn.`,
      pass: Math.abs(V / c.out("designV") - 1) < 1e-3 && Math.abs(cutoff / c.out("designCutoff") - 1) < 1e-3 &&
        c.out("designLoss") < c.out("smfLoss"),
    };
  },
});
