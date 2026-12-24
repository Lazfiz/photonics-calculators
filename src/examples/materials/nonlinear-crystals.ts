import { defineExample } from "../types";

export default defineExample({
  href: "/materials/nonlinear-crystals",
  title: "Green light from a 2 W laser in lithium niobate",
  scenario:
    "A continuous 1064 nm laser of 2 W is doubled to 532 nm in one pass through 10 mm of periodically poled lithium niobate. The beam is focused to a radius of 17 µm. " +
    "How much green light comes out?",
  inputs: { material: "ppln", length: 10, pumpPower: 2, waist: 17 },
  results: ["shgPower", "efficiency", "K", "xi", "kOptimum"],
  steps(c) {
    return [
      `With perfect phase matching for a plane wave the crystal converts ${c.output("K")}. At 2 W this is ${c.output("efficiency")}, or ${c.value(1000 * c.out("shgPower"), "mW")} of green light.`,
      `The focus is close to the best one: ξ = L/b = ${c.output("xi")}, and the optimum waist is ${c.output("waistOptimum")}.`,
      `A tight focus shifts the phase on its way through. Tuning the crystal temperature a little makes up for that and lifts the conversion to ${c.output("kOptimum")}, about ${c.value(1000 * (c.out("kOptimum") / 100) * 4, "mW")}.`,
      "So the temperature is set for the most green light, not calculated. At higher power green light can damage lithium niobate slowly, which is why it is often doped with magnesium oxide or kept warm.",
    ];
  },
  check(c) {
    const known = 1.068 / c.out("h");
    return {
      text:
        `Boyd and Kleinman found the best focus at ξ = 2.84 with h = 1.068. Here h is ${c.output("h")} without tuning, so tuning can gain a factor of ${c.value(known, "")}. ` +
        `The page's two values have a ratio of ${c.value(c.out("kOptimum") / c.out("K"), "")}.`,
      pass: Math.abs(known / (c.out("kOptimum") / c.out("K")) - 1) < 0.01 && Math.abs(c.out("xi") / 2.84 - 1) < 0.1,
    };
  },
});
