import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/spectral-deconvolution",
  title: "One broad band or two?",
  scenario:
    "A dye mixture has two bands of equal height at 500 and 520 nm. Each is 20 nm wide, and the noise is 2 % of the height. " +
    "Can both still be recognized in the sum?",
  inputs: { mode: "bands", profile: "gaussian", peaks: "500:20:1,520:20:1", noise: 0.02 },
  results: ["bandPeak", "bandHeight", "bandFwhm", "fitHeight1"],
  steps(c) {
    return [
      `The sum has two humps of height ${c.output("bandHeight")}, with a dip to 1.00 halfway between them. The dip is only ${c.value(100 * (1 - 1 / c.out("bandHeight")), "%", 2)} deep.`,
      `That is about four times the noise, so both bands can just be seen. Together they look like one band ${c.value(c.out("bandFwhm"), "nm")} wide.`,
      `The tails push the humps towards each other. The upper one is at ${c.value(c.out("bandPeak"), "nm", 4)} instead of 520 nm, so positions should not be read off the curve directly.`,
      `A fit does better. It finds a height of ${c.output("fitHeight1")} for the first band instead of 1. This is the best case, because the positions and widths were known in advance.`,
    ];
  },
  check(c) {
    const g = (x: number, x0: number) => 2 ** -(((2 * (x - x0)) / 20) ** 2);
    const x = c.out("bandPeak");
    return {
      text:
        `Halfway, at 510 nm, each band has dropped to one half, and the sum is ${c.value(g(510, 500) + g(510, 520), "")}. At ${c.value(x, "nm", 4)} they add ${c.value(g(x, 520), "")} and ${c.value(g(x, 500), "")}, together ${c.value(g(x, 500) + g(x, 520), "")}.`,
      pass: Math.abs((g(x, 500) + g(x, 520)) / c.out("bandHeight") - 1) < 1e-3 && Math.abs(g(510, 500) + g(510, 520) - 1) < 1e-9,
    };
  },
});
