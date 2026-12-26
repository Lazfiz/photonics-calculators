import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/photodiode-speed",
  title: "A photodiode for a fast red light link",
  scenario:
    "A data link with plastic fibre uses red light at 650 nm. A silicon photodiode with an area of 1 mm² drives a 50 Ω input. " +
    "What limits its speed: the capacitance, the travel of the charges, or slow charges from the depth of the silicon?",
  inputs: { wavelength: 650, loadResistance: 50 },
  results: ["rcBandwidth", "transitLimit", "driftShare", "totalBandwidth"],
  steps(c) {
    return [
      `With ${c.output("capacitance")} and 50 Ω the electrical limit is ${c.value(c.out("rcBandwidth") / 1e6, "MHz")}. The charges cross the active layer much faster, with a limit of ${c.value(c.out("transitLimit") / 1e9, "GHz")}.`,
      `Red light is absorbed near the surface. ${c.output("driftShare")} of the current arises in the active layer, where the field pulls it out at once. The slow rest is too small to matter.`,
      `Together the diode reaches ${c.value(c.out("totalBandwidth") / 1e6, "MHz")}. The capacitance is the bottleneck, so a smaller diode would be faster, if the light can be focused onto it.`,
      "In the near infrared this would be different. The light goes deeper, more charges come from below the active layer, and the slow part sets the speed.",
    ];
  },
  check(c) {
    const f = 1 / (2 * Math.PI * 50 * 10e-12);
    const both = 1 / Math.sqrt(1 / f ** 2 + 1 / c.out("transitLimit") ** 2);
    return {
      text:
        `1/(2πRC) with 50 Ω and 10 pF is ${c.value(f / 1e6, "MHz")}. Combined with the transit limit it is ${c.value(both / 1e6, "MHz")}. The slow charges take away another ${c.value(100 * (1 - c.out("totalBandwidth") / both), "%", 2)}.`,
      pass: Math.abs(f / c.out("rcBandwidth") - 1) < 1e-3 && Math.abs(both / c.out("combinedBandwidth") - 1) < 1e-3 && c.out("totalBandwidth") < both,
    };
  },
});
