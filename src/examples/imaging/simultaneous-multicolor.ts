import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/simultaneous-multicolor",
  title: "Three colours at once or one after the other?",
  scenario:
    "Living cells carry three labels: mTagBFP2, EGFP and mCherry. Three lasers and three filters serve three cameras. The cells move, so all colours should be taken at once. " +
    "How much do the colours mix?",
  inputs: {
    numChannels: 3, dye1: "mTagBFP2", laser1: 405, center1: 450, width1: 50, dye2: "EGFP", laser2: 488, center2: 525, width2: 40,
    dye3: "mCherry", laser3: 561, center3: 610, width3: 60, photonFlux: 40000, exposureMs: 10, readoutMs: 5,
  },
  results: ["fpsSimultaneous", "fpsSequential", "spill21", "spill32", "snrOwn", "worstSnr"],
  steps(c) {
    return [
      `At once the cameras reach ${c.output("fpsSimultaneous")}, one after the other ${c.output("fpsSequential")}.`,
      `The price is mixing. The blue label has a long tail to the green and puts ${c.output("spill21")} of its signal into the EGFP channel. EGFP puts ${c.output("spill32")} into the red one.`,
      `The mixing can be subtracted later, but its noise stays. The signal-to-noise ratio in the green channel falls from ${c.output("snrOwn")} to ${c.output("snr2")}.`,
      "That loss is small, so taking the colours at once is the better choice for moving cells. It gets worse when the blue label is much brighter than the green one. Here all three are equally bright.",
    ];
  },
  check(c) {
    const own = 40000 * 0.01 * 0.9;
    const mixed = own / Math.sqrt(own * (1 + (c.out("spill21") + c.out("spill23")) / 100) + 1.5 ** 2);
    return {
      text:
        `Each label gives ${c.value(own, "e⁻")} in 10 ms. With the blue light on top and 1.5 e⁻ read noise, the green channel scatters by ${c.value(own / mixed, "e⁻")}. ` +
        `The ratio is ${c.value(mixed, "")}.`,
      pass: Math.abs(mixed / c.out("snr2") - 1) < 1e-3 && Math.abs(c.out("fpsSimultaneous") / c.out("fpsSequential") - 3) < 1e-9,
    };
  },
});
