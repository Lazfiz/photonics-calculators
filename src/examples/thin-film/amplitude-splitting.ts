import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/amplitude-splitting",
  title: "A free-standing silicon membrane as a Fabry–Pérot etalon",
  scenario:
    "A free-standing silicon membrane, 10 µm thick, sits in an infrared beam (n = 3.48 near 1.5 µm). Each face " +
    "reflects part of the light, so the membrane acts as an etalon. How sharp are its transmission fringes?",
  inputs: { n1: 1, nFilm: 3.48, n2: 1, thickness: 10000 },
  results: ["r01", "r12", "coefficientOfFinesse", "finesse"],
  steps(c) {
    return [
      `At the front face the field reflects with r₀₁ = (n₁ − n)/(n₁ + n) = ${c.output("r01")}; at the back face ` +
        `r₁₂ = ${c.output("r12")}, the same size with opposite sign.`,
      `The coefficient of finesse 4R/(1 − R)², with R = |r₀₁ r₁₂|, is ${c.output("coefficientOfFinesse")}.`,
      `The finesse, fringe spacing over fringe width, is ${c.output("finesse")}: broad fringes, but deep enough to ` +
        "modulate the transmission by more than a factor of three as the wavelength changes.",
    ];
  },
  check(c) {
    const n = c.inputs.nFilm as number;
    const r = (1 - n) / (1 + n);
    const R = r * r;
    const F = (4 * R) / (1 - R) ** 2;
    const finesse = Math.PI / (2 * Math.asin(1 / Math.sqrt(F)));
    return {
      text:
        `r = (1 − 3.48)/(1 + 3.48) = ${c.value(r, "", 4)}, R = ${c.value(R, "", 3)}, F = ${c.value(F, "", 4)}, and the ` +
        `exact finesse π/(2 arcsin(1/√F)) = ${c.value(finesse, "", 4)}. The peak-to-valley ratio is 1 + F = ${c.value(1 + F, "", 3)}.`,
      pass: Math.abs(r / c.out("r01") - 1) < 1e-9 && Math.abs(F / c.out("coefficientOfFinesse") - 1) < 1e-9 &&
        Math.abs(finesse / c.out("finesse") - 1) < 1e-3,
    };
  },
});
