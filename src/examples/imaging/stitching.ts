import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/stitching",
  title: "Stitching a slide scan of 432 tiles",
  scenario:
    "A slide scanner covers a tissue section with 24 × 18 tiles of 2048 × 2048 pixels, overlapping by 10 %. Neighbouring tiles register to 0.5 pixel, " +
    "and their brightness differs by up to 4 %. Can the tiles be placed one after another, or do they need a global fit?",
  inputs: { gridCols: 24, gridRows: 18, tileWidth: 2048, tileHeight: 2048, blendWidth: 100, illuminationVar: 4 },
  results: [["mosaicWidth", 5], ["mosaicHeight", 5], "chainMax", "globalMax", "efficiency"],
  steps(c) {
    return [
      `The mosaic is ${c.output("mosaicWidth", 5)} wide and ${c.output("mosaicHeight", 5)} high. The overlap costs time: ${c.output("efficiency")} of the recorded pixels end up in it.`,
      `Placed one after another, the tiles add up their errors like a random walk, ${c.output("chainMax")} at the far corner.`,
      `A global fit uses every overlap at once and holds the worst tile to ${c.output("globalMax")}.`,
      `Blending over 100 pixels spreads the 4 % brightness step to ${c.output("seamSlope")}, too gradual to show as a line. Correcting the uneven lighting first is still better.`,
    ];
  },
  check(c) {
    const steps = 23 + 17;
    const width = 24 * 2048 - 23 * 205;
    return {
      text:
        `From one corner to the other is 23 + 17 = ${c.value(steps, "", 2)} joints, and √${c.value(steps, "", 2)} × 0.5 px is ${c.value(Math.sqrt(steps) * 0.5, "px")}. ` +
        `24 tiles of 2048 pixels less 23 overlaps of 205 make ${c.value(width, "px", 5)}.`,
      pass: Math.abs((Math.sqrt(steps) * 0.5) / c.out("chainMax") - 1) < 1e-9 && width === c.out("mosaicWidth"),
    };
  },
});
