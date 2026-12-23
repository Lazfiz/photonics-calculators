import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/uv-blocking",
  title: "UV coating for the glass of a display case",
  scenario:
    "The glass of a museum case should reflect ultraviolet from 300 to 380 nm and pass the visible light. The coating uses layers with indices of 2.1 and 1.47, ten periods per stack. " +
    "How many layers does it take, and does it tint the view?",
  inputs: { blockFrom: 300, blockTo: 380, pairs: 10 },
  results: ["meanReflectance", "minReflectance", "meanTransmittance", "edgeWavelength", ["layerCount", 2]],
  steps(c) {
    return [
      `One stack of quarter-wave layers reflects only a limited band, so the design puts ${c.value(c.out("stackCount"), "stacks", 1)} behind each other, ${c.value(c.out("layerCount"), "layers", 2)} in all.`,
      `From 300 to 380 nm the coating reflects ${c.output("meanReflectance")} on average. At its weakest point, near the edge, it is ${c.output("minReflectance")}.`,
      `The change to passing happens at ${c.output("edgeWavelength")}. From 420 to 700 nm ${c.output("meanTransmittance")} gets through, so colours stay natural.`,
      "Light that arrives at an angle shifts the band to shorter wavelengths and opens a gap near 380 nm. Real designs reach a little farther into the violet for that reason.",
    ];
  },
  check(c) {
    const half = (2 / Math.PI) * Math.asin((2.1 - 1.47) / (2.1 + 1.47));
    const covered = (1 + half) / (1 - half);
    return {
      text:
        `A quarter-wave stack of these indices covers wavelengths in a ratio of ${c.value(covered, "")}. From 300 to 380 nm is a ratio of ${c.value(380 / 300, "")}: just too wide for one stack, ` +
        "well within reach of two.",
      pass: covered < 380 / 300 && covered ** 2 > 380 / 300 && c.out("stackCount") === 2,
    };
  },
});
