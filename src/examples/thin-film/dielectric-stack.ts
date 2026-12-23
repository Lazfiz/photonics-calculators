import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/dielectric-stack",
  title: "How many layer pairs for a 99.99 % mirror at 1064 nm?",
  scenario:
    "A laser cavity needs an end mirror that loses less than 0.01 % at 1064 nm. It is made of tantala and silica layers (n = 2.1 and 1.45) on fused silica. " +
    "Fifteen pairs are planned.",
  inputs: { nH: 2.1, nL: 1.45, nSub: 1.45, nInc: 1, numPairs: 15, designWl: 1064 },
  results: [["peakReflectance", 5], "bandShort", "bandLong"],
  steps(c) {
    const T = 100 - c.out("peakReflectance");
    const perPair = c.out("indexRatio") ** 2;
    return [
      `Every layer is a quarter wave thick, so the reflections of all ${c.output("layerCount", 2)} layers add up. The mirror reflects ${c.output("peakReflectance", 5)} at 1064 nm.`,
      `It transmits ${c.value(T, "%", 2)}, below the 0.01 % allowed.`,
      `Each further pair divides the transmission by (n_H/n_L)² = ${c.value(perPair, "")}. Two pairs fewer would leave ${c.value(T * perPair ** 2, "%", 2)}, which is over the limit.`,
      `The mirror works from about ${c.output("bandShort")} to ${c.output("bandLong")}. More pairs do not widen that band; only a larger index step does.`,
      "The page leaves out absorption and scatter. At this level they usually set the loss, not the transmission.",
    ];
  },
  check(c) {
    const pairs = (n: number) => Array.from({ length: n }, () => [[2.1, 1], [1.45, 1]] as const).flat();
    const T = 100 * (1 - stackReflectance(pairs(15), 1.45));
    const edge = 100 * stackReflectance(pairs(200), 1.45, 1064 / (c.out("bandLong") - 5)), outside = 100 * stackReflectance(pairs(200), 1.45, 1064 / (c.out("bandLong") + 5));
    return {
      text:
        `The admittance carried through the thirty layers gives a transmission of ${c.value(T, "%", 2)}. For a very thick stack of 200 pairs the reflectance falls from ` +
        `${c.value(edge, "%")} to ${c.value(outside, "%", 2)} within 5 nm either side of the long edge.`,
      pass: Math.abs(T - (100 - c.out("peakReflectance"))) < 1e-7 && T < 0.01 && edge > 99.9 && outside < 80,
    };
  },
});
