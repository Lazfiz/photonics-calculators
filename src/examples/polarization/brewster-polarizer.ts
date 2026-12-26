import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/brewster-polarizer",
  title: "Four tilted ZnSe plates as an infrared polarizer",
  scenario:
    "A CO₂ laser beam at 10.6 µm has to be polarized. Four zinc selenide plates (n = 2.40) are set up at Brewster's angle, one behind the other. " +
    "How clean is the polarization behind them?",
  inputs: { n2: 2.4, plates: 4 },
  results: ["thetaB", "rs", "Ts", "extinction", "dop"],
  steps(c) {
    return [
      `Brewster's angle is arctan n = ${c.output("thetaB")}. There the wanted polarization passes without any reflection.`,
      `Of the other one, each surface reflects ${c.value(100 * c.out("rs"), "%")}. After eight surfaces ${c.value(100 * c.out("Ts"), "%")} of it are left.`,
      `The wanted part is ${c.output("extinction")} times stronger. The degree of polarization is ${c.output("dop")}.`,
      `Without the light that bounces between the plates it would be ${c.output("dopSinglePass")}. If the plates are fanned out a little, this light leaves the beam and the result comes closer to that value. Absorption in the plates is not included.`,
    ];
  },
  check(c) {
    const inside = Math.asin(Math.sin(Math.atan(2.4)) / 2.4);
    const r = Math.sin(Math.atan(2.4) - inside) ** 2;
    const T = (1 - r) / (1 + 7 * r);
    return {
      text:
        `At Brewster's angle the beam in the plate runs at ${c.value((inside * 180) / Math.PI, "°")}, 90° from the reflected one. Fresnel's sin²(θ₁ − θ₂) gives ${c.value(r, "")} per surface, ` +
        `and eight surfaces with all their reflections pass (1 − r)/(1 + 7r) = ${c.value(T, "")}.`,
      pass: Math.abs(r / c.out("rs") - 1) < 1e-9 && Math.abs(T / c.out("Ts") - 1) < 1e-9,
    };
  },
});
