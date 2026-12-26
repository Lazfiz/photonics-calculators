import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/multi-core",
  title: "Seven cores in one fibre, and how much they mix",
  scenario:
    "A cable runs 50 km with a seven-core fibre. The cores are 45 µm apart, and neighbours are built slightly different on purpose. Along the route the fibre is bent with a radius of 300 mm. " +
    "How much light leaks from the outer cores into the middle one?",
  inputs: { deltaBeta: 2000, bendRadius: 300, fiberLength: 50 },
  results: ["kappa", "rpk", "pair", "worst"],
  steps(c) {
    return [
      `Side by side, two neighbouring cores exchange light only very slowly: the coupling coefficient is ${c.output("kappa")}.`,
      `The small difference keeps them out of step. A tight bend would undo that, below a radius of ${c.output("rpk")}. The 300 mm here are safely above it.`,
      `Over 50 km each neighbour passes on ${c.output("pair")}. The middle core has six of them and collects ${c.output("worst")}.`,
      "That is little enough for common modulation formats. In the cable the bend radius must stay above the critical value everywhere, also in splice boxes.",
    ];
  },
  check(c) {
    const pair = 10 * Math.log10(c.out("h") * 50e3);
    return {
      text:
        `The average power coupling of ${c.output("h")} over 50 km gives ${c.value(pair, "dB")} for one neighbour. ` +
        `Six neighbours add 10 log₁₀ 6 = ${c.value(10 * Math.log10(6), "dB")}, which leads to ${c.value(pair + 10 * Math.log10(6), "dB")}.`,
      pass: Math.abs(pair - c.out("pair")) < 0.01 && Math.abs(pair + 10 * Math.log10(6) - c.out("worst")) < 0.01,
    };
  },
});
