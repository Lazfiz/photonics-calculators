import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/excess-noise",
  title: "The noise cost of gain 10 in an InGaAs avalanche photodiode",
  scenario:
    "An InGaAs/InP avalanche photodiode runs at a gain of 10. Its ionization ratio is k = 0.4, much higher than the 0.02 of a good silicon device. " +
    "What does the gain cost, and when is it still worth it?",
  inputs: { gain: 10, kFactor: 0.4 },
  results: ["excessNoise", "noiseFigure", "snrRatio"],
  steps(c) {
    const F = c.out("excessNoise");
    return [
      `Not every electron is multiplied exactly 10 times. That scatter raises the shot-noise power by F = ${c.output("excessNoise")}, or ${c.output("noiseFigure")}.`,
      `With shot noise alone, the signal-to-noise ratio falls to ${c.output("snrRatio")} of that of a plain photodiode. The gain makes things worse, as if only ` +
        `${c.value(100 / F, "%", 2)} of the light arrived.`,
      `The gain pays off when the amplifier is the main noise source. Seen from the input, its noise shrinks 10 times, while the shot noise grows only √F = ${c.value(Math.sqrt(F), "")} times.`,
      `So raise the gain until the two are about equal, and no further: F grows with the gain, and at high gain it approaches k·M.`,
    ];
  },
  check(c) {
    const ideal = 2 - 1 / 10, worst = 10;
    const F = ideal + 0.4 * (worst - ideal);
    return {
      text:
        `The two limits are simple. If only electrons ionize, F = 2 − 1/M = ${c.value(ideal, "")}; if holes do it equally well, F = M = 10. With k = 0.4 the value lies 40 % of ` +
        `the way between them, at ${c.value(F, "")}. The silicon device would have ${c.value(ideal + 0.02 * (worst - ideal), "")}.`,
      pass: Math.abs(F / c.out("excessNoise") - 1) < 1e-9 && Math.abs(c.out("snrRatio") * Math.sqrt(F) - 1) < 1e-9,
    };
  },
});
