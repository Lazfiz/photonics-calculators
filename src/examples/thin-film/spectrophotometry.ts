import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/spectrophotometry",
  title: "How much light does a conductive film swallow?",
  scenario:
    "A touch screen carries a transparent, conductive film 150 nm thick with n = 1.9 and k = 0.01. " +
    "How much green light is lost in it, and how much is reflected?",
  inputs: { nFilm: 1.9, kFilm: 0.01, nSub: 1.52, thickness: 150 },
  results: ["halfWaves", "R", "T", "A"],
  steps(c) {
    return [
      `Even a small k counts: the absorption coefficient at 550 nm is ${c.output("alpha")}. In 150 nm the film absorbs ${c.value(100 * c.out("A"), "%")}.`,
      `The film is ${c.output("halfWaves")} half waves thick. Near a whole number, the reflections from its two surfaces hardly add anything, and it reflects ${c.value(100 * c.out("R"), "%")}, about as much as bare glass.`,
      `${c.value(100 * c.out("T"), "%")} go on into the glass. The back of the glass reflects some more, which is not included here.`,
      "At half the thickness the film would absorb half as much but reflect far more, because it would be close to a quarter wave. So a thinner film is not always the clearer one.",
    ];
  },
  check(c) {
    const single = 1 - Math.exp((-4 * Math.PI * 0.01 * 150) / 550);
    return {
      text:
        `Light that crosses the film once loses 1 − e^(−4πkd/λ) = ${c.value(100 * single, "%")}, close to the ${c.value(100 * c.out("A"), "%")} of the full calculation. Reflected, passed and absorbed light add up to ${c.value(100 * (c.out("R") + c.out("T") + c.out("A")), "%", 4)}.`,
      pass: Math.abs(single / c.out("A") - 1) < 0.05 && Math.abs(c.out("R") + c.out("T") + c.out("A") - 1) < 1e-9,
    };
  },
});
