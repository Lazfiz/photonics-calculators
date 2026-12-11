import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/tirf",
  title: "TIRF penetration depth at 67° with a 1.49 NA objective",
  scenario:
    "Through-objective TIRF on live cells: a 1.49 NA oil objective, a 1.518 coverslip, cells in medium of n = 1.33 and " +
    "488 nm excitation. The beam meets the coverslip at 67°. How deep into the cell does the excitation reach?",
  inputs: { na: 1.49, n1: 1.518, n2: 1.33, wavelength: 488, theta: 67 },
  results: ["criticalAngle", "depth", "intensityAt100nm"],
  steps(c) {
    return [
      `Total internal reflection starts at θ_c = arcsin(n₂/n₁) = ${c.output("criticalAngle")}. The objective reaches ` +
        `${c.output("maxAngle")}, so 67° is possible.`,
      `The evanescent intensity falls as exp(−z/d), with d = λ/(4π√(n₁² sin²θ − n₂²)) = ${c.output("depth")}.`,
      `At 100 nm, the depth of the plasma membrane and just past it, ${c.output("intensityAt100nm")} of the surface ` +
        "intensity is left. Steeper angles make the layer thinner.",
    ];
  },
  check(c) {
    const th = ((c.inputs.theta as number) * Math.PI) / 180;
    const n1 = c.inputs.n1 as number;
    const n2 = c.inputs.n2 as number;
    const d = (c.inputs.wavelength as number) / (4 * Math.PI * Math.sqrt((n1 * Math.sin(th)) ** 2 - n2 * n2));
    return {
      text: `488 nm/(4π√((1.518 sin 67°)² − 1.33²)) = ${c.value(d, "nm")}, and exp(−100/${c.value(d, "", 3)}) = ${c.value(100 * Math.exp(-100 / d), "%")}.`,
      pass: Math.abs(d / c.out("depth") - 1) < 1e-9 && Math.abs((100 * Math.exp(-100 / d)) / c.out("intensityAt100nm") - 1) < 1e-9,
    };
  },
});
