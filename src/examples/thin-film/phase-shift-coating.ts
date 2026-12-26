import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/phase-shift-coating",
  title: "Why a quarter-wave layer stops reflections",
  scenario:
    "A lens (n = 1.52) gets a layer of magnesium fluoride (n = 1.38), a quarter of a wavelength thick for 550 nm. " +
    "How do the reflections from its two surfaces combine, and why is a little light left?",
  inputs: { nFilm: 1.38, nSubstrate: 1.52, designWl: 550, fractionalThickness: 1 },
  results: ["thickness", "r01", "r12", "R", "argT"],
  steps(c) {
    return [
      `The layer is ${c.output("thickness")} thick. The front surface reflects ${c.output("r01")} of the light's amplitude, the back surface ${c.output("r12")}.`,
      "Light from the back surface travels through the layer twice. That is half a wave, so it returns exactly out of step and cancels part of the front reflection.",
      `The two are not equally strong, so ${c.output("R")} remain. Without the layer it would be ${c.value(100 * (0.52 / 2.52) ** 2, "%")}.`,
      `Light that passes through is delayed by ${c.output("argT")}, a quarter wave. An index of ${c.value(Math.sqrt(1.52), "")} would cancel the reflection completely, but no common, durable coating material has one that low.`,
    ];
  },
  check(c) {
    const a = c.out("r01"), b = c.out("r12");
    const r = (a - b) / (1 - a * b);
    const R = ((1.52 - 1.38 ** 2) / (1.52 + 1.38 ** 2)) ** 2;
    return {
      text:
        `Subtracting the two amplitudes, with the light that bounces more than once, gives (r₀₁ − r₁₂)/(1 − r₀₁r₁₂) = ${c.value(r, "")}. Its square is ${c.value(100 * r * r, "%")}. The usual formula ((n_s − n²)/(n_s + n²))² gives ${c.value(100 * R, "%")}.`,
      pass: Math.abs((100 * r * r) / c.out("R") - 1) < 1e-6 && Math.abs((100 * R) / c.out("R") - 1) < 1e-6,
    };
  },
});
