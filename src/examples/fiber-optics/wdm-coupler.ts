import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/wdm-coupler",
  title: "40 channels in the C band",
  scenario:
    "A multiplexer combines 40 channels, 0.8 nm apart, around 1550 nm. Each filter passes 0.45 nm at half maximum. " +
    "Do the channels fit into the C band, and how well are neighbours separated?",
  inputs: { channelCount: 40, channelSpacing: 0.8, passbandWidth: 0.45 },
  results: ["frequencySpacing", ["firstChannel", 5], ["lastChannel", 5], "isolation"],
  steps(c) {
    return [
      `0.8 nm at 1550 nm is ${c.output("frequencySpacing")}, the usual 100 GHz grid.`,
      `The channels run from ${c.output("firstChannel", 5)} to ${c.output("lastChannel", 5)}, ${c.output("totalBandwidth")} in all. The C band reaches from 1530 to 1565 nm, so the last one falls just outside. Shifting the centre to 1547 nm solves that.`,
      `A neighbouring channel is suppressed by ${c.output("isolation")}, if the filters have a Gaussian shape.`,
      "Real filters have a floor, often between 25 and 40 dB. With 37 more channels farther away, their sum can matter more than that of the two nearest ones.",
    ];
  },
  check(c) {
    const spacing = (c0 * 0.8e-9) / 1550e-9 ** 2 / 1e9;
    const isolation = 10 * Math.log10(2) * (0.8 / 0.225) ** 2;
    return {
      text:
        `cΔλ/λ² is ${c.value(spacing, "GHz")}. A Gaussian filter is 3.01 dB down at half its width, 0.225 nm, and the decibels grow with the square of the distance: ` +
        `3.01 × (0.8/0.225)² = ${c.value(isolation, "dB")}.`,
      pass: Math.abs(spacing / c.out("frequencySpacing") - 1) < 1e-3 && Math.abs(isolation / c.out("isolation") - 1) < 1e-3 && c.out("lastChannel") > 1565 && 1547 + 15.7 < 1565 && 1547 - 15.7 > 1530,
    };
  },
});
