import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/double-layer-ar",
  title: "A two-layer V-coat for 1064 nm on BK7",
  scenario:
    "A lens of BK7 (n = 1.507 at 1064 nm) sits inside a laser cavity, where a single MgF₂ layer reflects too much. A second " +
    "layer of index 1.7 goes underneath the MgF₂ (n = 1.38).",
  inputs: { n1: 1.38, n2: 1.7, nSub: 1.507, nInc: 1, designWl: 1064 },
  results: ["d1", "d2", "reflectance", ["n2ForZero", 4]],
  steps(c) {
    const single = ((1 - 1.38 ** 2 / 1.507) / (1 + 1.38 ** 2 / 1.507)) ** 2 * 100;
    return [
      `Each layer is a quarter wave thick: ${c.output("d1")} of MgF₂ over ${c.output("d2")} of the inner material.`,
      `The single MgF₂ layer would leave ${c.value(single, "%")} per surface. With the second layer the calculated ` +
        `reflectance is ${c.output("reflectance", 2)}.`,
      `It would vanish for an inner index of ${c.output("n2ForZero", 4)}, so 1.7 is already close.`,
      "In practice thickness errors set the floor, not the indices, and the reflectance rises on either side of 1064 nm.",
    ];
  },
  check(c) {
    const n = [1, c.inputs.n1 as number, c.inputs.n2 as number, c.inputs.nSub as number];
    const r = [0, 1, 2].map((i) => (n[i] - n[i + 1]) / (n[i] + n[i + 1]));
    const sum = r[0] - r[1] + r[2];
    return {
      text:
        `The three surfaces reflect amplitudes of ${r.map((x) => c.value(x, "")).join(", ")}. A quarter wave flips the sign of ` +
        `the middle one relative to the others, so they add up to ${c.value(sum, "", 2)}, or ${c.value(sum * sum * 100, "%", 2)} in power: nearly nothing, as calculated.`,
      pass: sum * sum * 100 < 0.01 && c.out("reflectance") < 0.01,
    };
  },
});
