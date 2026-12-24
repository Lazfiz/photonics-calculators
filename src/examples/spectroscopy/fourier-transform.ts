import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/fourier-transform",
  title: "Weak vibration next to a strong one",
  scenario:
    "A sensor on a motor is read 1000 times per second for one second. A strong vibration at 50.5 Hz hides a weak one at 62 Hz with 1 % of its amplitude. " +
    "Does a Hann window bring it out?",
  inputs: { window: "hanning", freq1: 50.5, freq2: 62, amp2: 0.01, sampleRate: 1000, nPoints: 1000, noise: 0 },
  results: ["binSpacing", "nyquist", "tone1Read", "tone2Read"],
  steps(c) {
    return [
      `One second of data gives lines ${c.output("binSpacing")} apart, up to ${c.output("nyquist")}.`,
      "The strong tone lies halfway between two lines and does not fit a whole number of times into the second. Without a window it therefore spills over the whole spectrum.",
      `The Hann window fades the data in and out and confines the spill to a few lines. At 62 Hz the reading is ${c.output("tone2Read")}, very close to the true 0.01.`,
      `The price is a wider peak. The strong tone, between two lines, reads ${c.output("tone1Read")} instead of 1.`,
    ];
  },
  check(c) {
    const read = (hann: boolean) => {
      let re = 0, im = 0, weight = 0;
      for (let i = 0; i < 1000; i++) {
        const w = hann ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 1000) : 1;
        const x = Math.sin(2 * Math.PI * 0.0505 * i) + 0.01 * Math.sin(2 * Math.PI * 0.062 * i);
        re += w * x * Math.cos(2 * Math.PI * 0.062 * i);
        im += w * x * Math.sin(2 * Math.PI * 0.062 * i);
        weight += w;
      }
      return (2 * Math.hypot(re, im)) / weight;
    };
    const plain = read(false), hann = read(true);
    return {
      text:
        `Summing the 1000 samples directly gives ${c.value(hann, "")} at 62 Hz with the window and ${c.value(plain, "")} without it. The plain reading is almost all spill from the strong tone.`,
      pass: Math.abs(hann / c.out("tone2Read") - 1) < 0.02 && Math.abs(hann / 0.01 - 1) < 0.02 && plain > 0.02,
    };
  },
});
