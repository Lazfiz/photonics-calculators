import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polarizing-beamsplitter",
  title: "A cube polarizer made with SF5 glass",
  scenario:
    "A polarizing cube for 633 nm uses five pairs of TiO₂ (n = 2.35) and MgF₂ (n = 1.38) and one more layer of TiO₂ " +
    "between prisms of SF5 glass, n = 1.667. Light hits the coating at 45°. How clean are the two outputs?",
  inputs: { nH: 2.35, nL: 1.38, nGlass: 1.667, pairs: 5, lambda0: 633, angleDeg: 45 },
  results: ["Tp", "Ts", "transmittedExtinction", "reflectedExtinction"],
  steps(c) {
    return [
      "Inside the stack p light meets every boundary near Brewster's angle and passes. For s light the reflections add up.",
      `The transmitted beam holds ${c.value(100 * c.out("Tp"), "%")} of the p light and ${c.value(1e6 * c.out("Ts"), "ppm")} of the s light, ` +
        `an extinction ratio of ${c.output("transmittedExtinction")}.`,
      `In the reflected beam ${c.value(100 * c.out("Rp"), "%")} of the p light joins the s light, so its extinction ratio is only ` +
        `${c.output("reflectedExtinction")}.`,
      "Use the transmitted beam where purity matters, or put a second polarizer into the reflected one.",
    ];
  },
  check(c) {
    const nH = c.inputs.nH as number, nL = c.inputs.nL as number;
    const invariant = (nH * nL) / Math.hypot(nH, nL);
    const angle = (Math.asin(invariant / (c.inputs.nGlass as number)) * 180) / Math.PI;
    return {
      text:
        `Brewster's condition between the two coatings, tan θ_H = n_L/n_H, needs n sin θ = ${c.value(invariant, "")}. In this glass that is ` +
        `${c.value(angle, "°")}, close to 45°.`,
      pass: Math.abs(angle - c.out("matchedAngle")) < 1e-3 && Math.abs(angle - 45) < 1 && c.out("interfaceRp") < 1e-3,
    };
  },
});
