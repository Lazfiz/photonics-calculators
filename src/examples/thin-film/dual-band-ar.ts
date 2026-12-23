import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/dual-band-ar",
  title: "One coating for a red pilot beam and 1550 nm",
  scenario:
    "A window has to pass a 1550 nm beam and the red 633 nm beam used to align it. The coating has three layers on glass: MgF₂ outside " +
    "(n = 1.38), then ZrO₂ (n = 2.1), then Al₂O₃ (n = 1.65). The page fits the thicknesses.",
  inputs: { wl1: 633, wl2: 1550, n1: 1.38, n2: 2.1, n3: 1.65, nSub: 1.52 },
  results: ["R1", "R2", "d1", "d2", "d3"],
  steps(c) {
    return [
      `Uncoated glass reflects ${c.output("bareReflectance")} at each face.`,
      `The fit gives ${c.output("d1")} of MgF₂, ${c.output("d2")} of ZrO₂ and ${c.output("d3")} of Al₂O₃.`,
      `That leaves ${c.output("R1", 2)} at 633 nm and ${c.output("R2", 2)} at 1550 nm.`,
      `Around 633 nm the reflectance stays below 1 % from ${c.output("band1Low")} to ${c.output("band1High")}. That range is the margin for ` +
        "thickness errors and for tilting the window.",
    ];
  },
  check(c) {
    const quarters = (n: number, d: number) => (4 * n * d) / 633;
    const n = [c.inputs.n1 as number, c.inputs.n2 as number, c.inputs.n3 as number];
    const layers = n.map((x, i) => [x, quarters(x, c.out(`d${i + 1}`))] as const);
    const R = [1, 633 / 1550].map((g) => 100 * stackReflectance(layers, c.inputs.nSub as number, g));
    return {
      text:
        `Built up from the glass with these thicknesses, the three layers reflect ${c.value(R[0], "%", 2)} at 633 nm and ${c.value(R[1], "%", 2)} at ` +
        "1550 nm.",
      pass: Math.abs(R[0] - c.out("R1")) < 1e-4 && Math.abs(R[1] - c.out("R2")) < 1e-4 && Math.max(...R) < 1,
    };
  },
});
