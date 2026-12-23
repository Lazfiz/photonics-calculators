import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/optical-density",
  title: "Two filters in front of a camera",
  scenario:
    "A 500 mW beam has to be imaged on a camera that takes at most 1 mW. An absorbing OD 2 filter and an OD 1.5 filter are at " +
    "hand. Stacked, their densities add to 3.5.",
  inputs: { mode: "abs", absorbance: 3.5 },
  results: ["transmission", "attenuationDb", "filterFactor", "stops"],
  steps(c) {
    return [
      `The stack transmits 10^(−OD) = ${c.output("transmission")}.`,
      `Of 500 mW, ${c.value((500 * c.out("transmission")) / 100, "mW")} reaches the camera, below the 1 mW it takes.`,
      `The same filter pair is ${c.output("attenuationDb")} on an optical power meter and ${c.output("stops")} in photographic terms.`,
      `The first filter absorbs nearly all of the 500 mW, so its own power rating has to be checked separately.`,
    ];
  },
  check(c) {
    const first = 500 * 10 ** -2;
    const second = first * 10 ** -1.5;
    return {
      text:
        `One filter at a time: OD 2 leaves ${c.value(first, "mW")} and OD 1.5 passes ${c.value(100 * 10 ** -1.5, "%")} of that, ` +
        `${c.value(second, "mW")}.`,
      pass: Math.abs(second / ((500 * c.out("transmission")) / 100) - 1) < 1e-9 && second < 1,
    };
  },
});
