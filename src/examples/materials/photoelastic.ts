import { defineExample } from "../types";

export default defineExample({
  href: "/materials/photoelastic",
  title: "Clamped N-BK7 window between crossed polarizers",
  scenario:
    "A 12 mm thick N-BK7 window is clamped in its mount, with a stress of 2 MPa across the beam. It sits in a polarization measurement at 633 nm. " +
    "How much does the clamp disturb it?",
  inputs: { material: "n-bk7", stress: 2, thickness: 12 },
  results: ["deltaN", "retardance", "order", "halfWaveStress"],
  steps(c) {
    const leak = Math.sin(c.out("phase") / 2) ** 2;
    return [
      `The stress makes the glass birefringent by Cσ = ${c.output("deltaN")}, with C = ${c.value(c.out("coefficient"), "× 10⁻¹² Pa⁻¹")}.`,
      `Over 12 mm this adds up to ${c.output("retardance")}, or ${c.output("order")} of a wave.`,
      `Between crossed polarizers, with the stress at 45°, the window passes sin²(Γ/2) = ${c.value(100 * leak, "%")} where it should be dark.`,
      `At ${c.output("halfWaveStress")} it would act as a half-wave plate. A softer mount helps, and so does a glass with a smaller coefficient, such as dense flint.`,
    ];
  },
  check(c) {
    const nm = 2.77e-12 * 2e6 * 0.012 * 1e9;
    return {
      text:
        `2.77 × 10⁻¹² Pa⁻¹ × 2 MPa × 12 mm = ${c.value(nm, "nm")}, and 633 nm/2 is ${c.value(316.5 / nm, "")} times that. The half-wave stress is higher than 2 MPa by the same factor, ` +
        `${c.value(c.out("halfWaveStress") / 2, "")}.`,
      pass: Math.abs(nm / c.out("retardance") - 1) < 1e-3 && Math.abs(316.5 / nm / (c.out("halfWaveStress") / 2) - 1) < 1e-3,
    };
  },
});
