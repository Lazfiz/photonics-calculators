import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/dual-comb-spectroscopy",
  title: "Two microresonator combs read 4 THz in under a microsecond",
  scenario:
    "Two microresonator combs repeat at 21.9815 and 21.9842 GHz and cover 1535 to 1567 nm, 181 teeth. One detector records their beat. " +
    "The numbers are from Suh et al. (Science 354, 600, 2016). What electrical bandwidth does the detector need?",
  inputs: { repRate1: 21981.5, repRate2: 21984.2, centerWavelength: 1551, numModes: 181 },
  results: ["deltaFr", "opticalBandwidth", "updateTime", "compression"],
  steps(c) {
    const electrical = (c.out("opticalBandwidth") * 1e6) / c.out("compression");
    return [
      `The combs differ by ${c.value(c.out("deltaFr") / 1e6, "MHz", 2)}. Each pair of teeth therefore beats at its own radio frequency, and the pairs are that far apart.`,
      `This shrinks the optical scale ${c.output("compression")} times: ${c.output("opticalBandwidth")} of light becomes ${c.value(electrical, "MHz")} of electrical signal.`,
      `One full spectrum takes 1/Δf_r = ${c.value(c.out("updateTime") * 1e3, "µs")}. Averaging many of them lowers the noise.`,
      `The price is resolution: the teeth sample the spectrum only every ${c.value(c.out("toothSpacing") / 1e3, "GHz")}. That suits broad features, not the lines of a thin gas.`,
    ];
  },
  check(c) {
    const span = (c0 / 1535e-9 - c0 / 1567e-9) / 1e12;
    const electrical = 180 * (21984.2 - 21981.5);
    return {
      text:
        `The paper gives a difference of 2.6 MHz; its two rounded rates leave ${c.value(c.out("deltaFr") / 1e6, "MHz", 2)}. From 1535 to 1567 nm is ${c.value(span, "THz")}, and the ` +
        `180 gaps between teeth take ${c.value(electrical, "MHz")}, within the 500 MHz of the paper.`,
      pass: Math.abs(c.out("deltaFr") / 1e6 - 2.6) < 0.15 && Math.abs(span / c.out("opticalBandwidth") - 1) < 0.02 && electrical < 500,
    };
  },
});
