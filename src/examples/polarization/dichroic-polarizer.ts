import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/dichroic-polarizer",
  title: "Sheet polarizers for a camera ring light",
  scenario:
    "Reflections on shiny parts are to be removed with a polarizing sheet on the ring light and a crossed one on the camera. The sheet is 0.1 mm thick. " +
    "How much of the glare gets through, and how much light is lost?",
  inputs: { wavelength: 550, thickness: 0.1 },
  results: ["k1", "extinctionDb", "single"],
  steps(c) {
    return [
      `Along its pass axis the sheet lets ${c.value(100 * c.out("k1"), "%")} through. Across it only ${c.value(100 * 10 ** c.out("log10K2"), "%")} remain, a ratio of ${c.output("extinctionDb")}.`,
      `One sheet passes ${c.value(100 * c.out("single"), "%")} of the unpolarized light from the lamp.`,
      `Glare keeps its polarization and meets the crossed sheet. ${c.value(100 * 10 ** c.out("log10Crossed"), "%")} of the lamp light gets through that way.`,
      `Matt surfaces scramble the polarization, so their light passes the second sheet by about ${c.value(100 * c.out("single"), "%", 2)}. The camera sees roughly ${c.value(100 * c.out("single") ** 2, "%", 2)} of it, and the exposure has to be about ${c.value(1 / c.out("single") ** 2, "times", 1)} longer.`,
    ];
  },
  check(c) {
    const pass = (n: number, k: number) => {
      const r = ((n - 1) ** 2 + k * k) / ((n + 1) ** 2 + k * k), a = Math.exp((-4 * Math.PI * k * 1e5) / 550);
      return ((1 - r) ** 2 * a) / (1 - r * r * a * a);
    };
    const k1 = pass(1.62, 1e-5), k2 = pass(1.64, 0.003);
    return {
      text:
        `By hand, the two faces and the absorption leave (1 − R)²·e^(−αd)/(1 − R²·e^(−2αd)) = ${c.value(100 * k1, "%")} along the pass axis and ${c.value(100 * k2, "%")} across it. ` +
        `Their product is ${c.value(100 * k1 * k2, "%")}. An ideal polarizer would pass 50 % of unpolarized light.`,
      pass: Math.abs(k1 / c.out("k1") - 1) < 1e-3 && Math.abs(k2 / 10 ** c.out("log10K2") - 1) < 1e-3 && c.out("single") < 0.5,
    };
  },
});
