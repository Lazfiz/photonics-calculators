import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/birefringence",
  title: "Retardation of a 0.5 mm MgF₂ plate at 633 nm",
  scenario:
    "A 0.5 mm magnesium fluoride window, cut with its optic axis in the plane of the plate, sits in a 633 nm HeNe beam. " +
    "How much retardation does it add between the two polarizations?",
  inputs: { crystal: "mgf2", wavelength: 633, thickness: 0.5 },
  results: ["dn", "waves", ["order", 1], "fraction"],
  steps(c) {
    return [
      `At 633 nm MgF₂ has nₒ = ${c.output("nO", 4)} and nₑ = ${c.output("nE", 4)}, so Δn = ${c.output("dn")}.`,
      `Over 0.5 mm that is |Δn| d/λ = ${c.output("waves")} of retardation, Γ = ${c.output("gamma")}.`,
      `Only the part beyond whole waves changes the polarization: ${c.output("order", 1)} whole waves plus ` +
        `${c.output("fraction")} of a wave. The window turns linear light into elliptical light unless its axis is ` +
        "aligned with the polarization.",
    ];
  },
  check(c) {
    const waves = (Math.abs(c.out("dn")) * (c.inputs.thickness as number) * 1e-3) / ((c.inputs.wavelength as number) * 1e-9);
    return {
      text:
        `${c.output("dn")} × 0.5 mm/633 nm = ${c.value(waves, "waves", 4)}, and 2π × that = ${c.value(2 * Math.PI * waves, "rad")}.`,
      pass: Math.abs(waves / c.out("waves") - 1) < 1e-9 && Math.abs(waves - c.out("order") - c.out("fraction")) < 1e-9,
    };
  },
});
