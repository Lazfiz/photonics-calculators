import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/protected-silver",
  title: "What the protective layer costs a silver mirror",
  scenario:
    "Silver reflects better than any other metal, but it tarnishes in air. A telescope mirror gets 50 nm of magnesium fluoride (n = 1.38) over the silver. " +
    "How much light does this protection cost?",
  inputs: { agThickness: 80, nProtect: 1.38, protectThick: 50 },
  results: ["bareVisMean", "visMean", "visMin", "nirMean"],
  steps(c) {
    return [
      `Bare silver reflects ${c.value(100 * c.out("bareVisMean"), "%")} of visible light on average. With the layer it is ${c.value(100 * c.out("visMean"), "%")}.`,
      `The loss is largest in the violet, where ${c.value(100 * c.out("visMin"), "%")} remain. In the near infrared the mirror reflects ${c.value(100 * c.out("nirMean"), "%")}.`,
      `One mirror hardly shows it. After four of them ${c.value(100 * c.out("visMean") ** 4, "%")} are left instead of ${c.value(100 * c.out("bareVisMean") ** 4, "%")}.`,
      "The silver data are from a very smooth laboratory film. Evaporated silver reflects somewhat less, and tarnished silver much less. That is why the small loss from the layer is worth it.",
    ];
  },
  check(c) {
    const ratio = (1 - c.out("visMean")) / (1 - c.out("bareVisMean"));
    return {
      text:
        `A clear layer absorbs nothing itself, but it lets more light into the silver. For a good metal the absorption can grow by at most n² = ${c.value(1.38 ** 2, "")}, at a quarter wave. Here it grows by ${c.value(ratio, "times")}, between 1 and that limit.`,
      pass: ratio > 1 && ratio < 1.38 ** 2,
    };
  },
});
