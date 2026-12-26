import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/liquid-crystal-polarizer",
  title: "The right gap for a twisted display cell",
  scenario:
    "A twisted liquid crystal display (90° twist, Δn = 0.1) sits between two parallel polarizers. Without voltage it should be black in green light (550 nm). " +
    "Spacers of 4.8 µm are available. Is that the right gap?",
  inputs: { cell: "twisted", wavelength: 550, neNo: 0.1, cellThickness: 4.8, twistAngle: 90, polarizer: 0, analyzer: 0 },
  results: ["waves", "firstMinimumThickness", "transmission"],
  steps(c) {
    return [
      `The cell should turn the polarization by 90°, so that the second polarizer blocks it. This works exactly only at certain gaps. The thinnest is (√3/2)λ/Δn = ${c.output("firstMinimumThickness")}.`,
      `With 4.8 µm the cell is only ${c.value(1000 * (4.8 - c.out("firstMinimumThickness")), "nm", 2)} off. The remaining light is ${c.output("transmission")} of what the first polarizer lets through.`,
      "The spacers fit. A thicker cell with a later minimum would also be dark, but it switches more slowly.",
      "In blue and red light the cell is off its minimum and leaks more. The model leaves out reflections, slanted viewing and the small tilt of the molecules at the glass.",
    ];
  },
  check(c) {
    const u = (2 * 0.1 * 4.8) / 0.55;
    const T = Math.sin((Math.PI / 2) * Math.sqrt(1 + u * u)) ** 2 / (1 + u * u);
    return {
      text:
        `The formula of Gooch and Tarry, sin²(½π√(1 + u²))/(1 + u²) with u = 2dΔn/λ = ${c.value(u, "")}, gives ${c.value(100 * T, "%")}. It is zero for u = √3 = ${c.value(Math.sqrt(3), "")}.`,
      pass: Math.abs(100 * T - c.out("transmission")) < 1e-6,
    };
  },
});
