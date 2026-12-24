import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/near-infrared",
  title: "Laser diode for an HCl gas sensor",
  scenario:
    "A sensor should detect hydrogen chloride in flue gas. The strong band of the molecule lies in the mid infrared, where parts are expensive. " +
    "Can a near-infrared diode reach the first overtone instead?",
  inputs: { omegaE: 2990.946, omegaExe: 52.8186 },
  results: ["nu1", "nu2", "nu3"],
  steps(c) {
    return [
      `The strong band sits at ${c.output("nu1", 4)}, which is ${c.value(1e4 / c.out("nu1"), "µm")}.`,
      `The first overtone is not at twice that but at ${c.output("nu2", 4)}, because the steps of a real bond shrink towards the top. In wavelength that is ${c.value(1e4 / c.out("nu2"), "µm", 4)}, within reach of diode lasers.`,
      `The second overtone would be at ${c.value(1e4 / c.out("nu3"), "µm", 4)}. Each further step makes the band much weaker, so the first one is the better choice.`,
      "The overtone absorbs far less than the main band. A long path or a multipass cell has to make up for it. The page gives positions, not strengths.",
    ];
  },
  check(c) {
    // −x·ψ″ + D(1 − e^(−q))²ψ = Eψ, with q = a(r − r_e), x = ω_e x_e and D = ω_e²/4x: levels by counting sign changes.
    const w = 2990.946, x = 52.8186, D = (w * w) / (4 * x), n = 3000, a = -0.9, h = 3.9 / n;
    const V = Array.from({ length: n }, (_, i) => D * (1 - Math.exp(-(a + (i + 1) * h))) ** 2 + (2 * x) / (h * h));
    const off = (x / (h * h)) ** 2;
    const below = (E: number) => { let count = 0, s = 1; for (let i = 0; i < n; i++) { s = V[i] - E - (i ? off / s : 0); if (s < 0) count++; } return count; };
    const level = (v: number) => { let lo = 0, hi = 12000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (below(m) > v) hi = m; else lo = m; } return (lo + hi) / 2; };
    const ground = level(0), nu1 = level(1) - ground, nu2 = level(2) - ground;
    return {
      text:
        `Solving the wave equation of the bond on a grid of 3000 points, without the level formula, gives ${c.value(nu1, "cm⁻¹", 4)} and ${c.value(nu2, "cm⁻¹", 4)}. ` +
        `Twice the main band would be ${c.value(2 * c.out("nu1"), "cm⁻¹", 4)}, ${c.value(2 * c.out("nu1") - c.out("nu2"), "cm⁻¹", 3)} too high.`,
      pass: Math.abs(nu1 / c.out("nu1") - 1) < 5e-4 && Math.abs(nu2 / c.out("nu2") - 1) < 5e-4,
    };
  },
});
