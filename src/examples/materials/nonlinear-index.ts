import { defineExample } from "../types";

export default defineExample({
  href: "/materials/nonlinear-index",
  title: "Self-phase modulation of 1 W through 1 km of single-mode fibre",
  scenario:
    "A 1550 nm pulse with 1 W peak power travels through 1 km of standard single-mode fibre with an 80 µm² effective " +
    "area. The peak intensity is 1 W/80 µm² = 1.25 MW/cm². How much nonlinear phase does the pulse pick up?",
  inputs: { material: "silica-fiber", intensity: 1.25e6, wavelength: 1550, length: 1e6, area: 80 },
  results: ["deltaN", "gamma", "phase"],
  steps(c) {
    return [
      `The intensity raises the index by Δn = n₂I = ${c.output("deltaN")}.`,
      `For a fibre, the nonlinear coefficient γ = 2πn₂/(λA_eff) is ${c.output("gamma")}.`,
      `Over 1 km the peak of the pulse gains φ = k₀n₂IL = ${c.output("phase")}. That is above 1 rad, so self-phase ` +
        "modulation broadens the spectrum noticeably.",
    ];
  },
  check(c) {
    const P = ((c.inputs.intensity as number) * 1e4 * (c.inputs.area as number)) * 1e-12;
    const L = (c.inputs.length as number) * 1e-6;
    const phi = c.out("gamma") * P * L;
    return {
      text:
        `The intensity times A_eff is the peak power, ${c.value(P, "W")}: γPL = ${c.output("gamma")} × ${c.value(P, "W")} × 1 km = ${c.value(phi, "rad")}, ` +
        "the same phase.",
      pass: Math.abs(phi / c.out("phase") - 1) < 1e-9,
    };
  },
});
