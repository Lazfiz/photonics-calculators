import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/diversity-reception",
  title: "Three small receivers against fading",
  scenario:
    "A 1 km link at 1550 nm fades in warm afternoon air, with Cn² = 1.8 × 10⁻¹⁴ m⁻²ᐟ³. It may drop out for one part in a million of the time. " +
    "The builder considers three receivers, 10 cm apart, of which the strongest is always used.",
  inputs: { combiner: "sc", numRx: 3, separation: 10, c2n: 1.8e-14 },
  results: ["singleMargin", "combinerMargin", "diversityGain", "scintillationIndex"],
  steps(c) {
    return [
      `The intensity at one point varies with a scintillation index of ${c.output("scintillationIndex")}.`,
      `A single receiver needs ${c.output("singleMargin")} of extra power to ride through the fades.`,
      `10 cm apart, the three receivers fade independently of each other. The margin falls to ${c.output("combinerMargin")}, a gain of ${c.output("diversityGain")}.`,
      "This counts turbulence only. Fog, rain and a pointing error hit all three receivers together, and there diversity gives nothing.",
    ];
  },
  check(c) {
    const s = Math.sqrt(Math.log(1 + c.out("scintillationIndex")));
    const margin = (z: number) => (10 / Math.LN10) * (z * s + (s * s) / 2);
    const three = margin(2.3263), one = margin(4.7534);
    return {
      text:
        `All three fade at once with a probability of p³. For one in a million, p may be 1 %, which is 2.326σ in the normal table, while one receiver alone needs 4.753σ. ` +
        `With σ = ${c.value(s, "")} for the logarithm of the intensity, the margins are ${c.value(three, "dB")} and ${c.value(one, "dB")}.`,
      pass: Math.abs(three - c.out("combinerMargin")) < 0.01 && Math.abs(one - c.out("singleMargin")) < 0.01,
    };
  },
});
