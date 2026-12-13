import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/apodization-comparison",
  title: "Picking a window for a 512-point FTIR interferogram",
  scenario:
    "A weak absorption line sits next to a strong one in a spectrum taken from a 512-point interferogram. The " +
    "window applied before the Fourier transform sets how much the strong line leaks into its neighbours. How do " +
    "the common windows compare?",
  inputs: { nPoints: 512 },
  results: ["sidelobe_boxcar", "sidelobe_hanning", "sidelobe_blackmanHarris", "enbw_hanning"],
  steps(c) {
    return [
      `Without a window (boxcar) the line shape is a sinc, whose first sidelobe is at ${c.output("sidelobe_boxcar")}: ` +
        "about a fifth of the line height, enough to hide a weak neighbour.",
      `A Hann window lowers the highest sidelobe to ${c.output("sidelobe_hanning")}. In exchange the line gets wider: ` +
        `its equivalent noise bandwidth is ${c.output("enbw_hanning")} bins instead of 1.`,
      `Blackman-Harris goes to ${c.output("sidelobe_blackmanHarris")} with ${c.output("enbw_blackmanHarris")} bins. ` +
        "For a weak line next to a strong one that is the safer choice; for two lines of similar strength, Hann " +
        "keeps more resolution.",
    ];
  },
  check(c) {
    const N = c.inputs.nPoints as number;
    let s1 = 0;
    let s2 = 0;
    for (let n = 0; n < N; n++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (N - 1));
      s1 += w;
      s2 += w * w;
    }
    const enbw = (N * s2) / (s1 * s1);
    return {
      text:
        `Summing the Hann window w = ½(1 − cos(2πn/(N − 1))) over 512 points gives N Σw²/(Σw)² = ` +
        `${c.value(enbw, "bins", 6)}, which is 1.5N/(N − 1).`,
      pass: Math.abs(enbw / c.out("enbw_hanning") - 1) < 1e-9,
    };
  },
});
