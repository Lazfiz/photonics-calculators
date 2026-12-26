import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/denoising-algorithms",
  title: "Smoothing a noisy image, and what it costs",
  scenario:
    "A camera image of 512 × 512 pixels has a noise of 12 counts. It is smoothed with a Gaussian filter of 1.5 pixels. " +
    "How much noise remains, and which details go with it?",
  inputs: { filter: "gaussian", sigmaSpatial: 1.5, inputNoise: 12 },
  results: ["outputNoise", "snrGain", "halfResponse", "responseQuarter"],
  steps(c) {
    return [
      `Each new pixel is a weighted mean of its neighbours. The noise falls from 12 to ${c.output("outputNoise")} counts, a gain of ${c.output("snrGain")}.`,
      `The filter also dims fine structures. Stripes with a period of ${c.value(1 / c.out("halfResponse"), "pixels", 2)} keep half their contrast.`,
      `Stripes with a period of 4 pixels keep ${c.value(100 * c.out("responseQuarter"), "%", 2)}. They are lost.`,
      "The gain holds for smooth areas only. If the image was sampled finely enough, with several pixels per resolved detail, little of value disappears.",
    ];
  },
  check(c) {
    const ratio = 1 / (2 * Math.sqrt(Math.PI) * 1.5);
    const quarter = Math.exp(-2 * (Math.PI * 1.5 * 0.25) ** 2);
    return {
      text:
        `A Gaussian averages over an area of 4πσ² = ${c.value(4 * Math.PI * 1.5 ** 2, "pixels")}. The square root of that is the noise reduction, so ${c.value(12 * ratio, "counts")} remain. ` +
        `Its transfer function e^(−2π²σ²f²) is ${c.value(quarter, "")} at 0.25 cycles per pixel.`,
      pass: Math.abs((12 * ratio) / c.out("outputNoise") - 1) < 0.005 && Math.abs(quarter - c.out("responseQuarter")) < 0.002,
    };
  },
});
