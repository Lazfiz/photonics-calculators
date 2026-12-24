import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-laser",
  title: "36 W ytterbium fibre laser",
  scenario:
    "A fibre laser at 1064 nm is pumped with 50 W at 976 nm. Its core is 10 µm wide with an NA of 0.075. The slope efficiency was measured as 75 % above 2 W of pump, and the fibre has 20 dB of small-signal gain. " +
    "The output coupler passes 90 %. Is that a sensible design?",
  inputs: { pumpPower: 50, slopeEfficiency: 75, smallSignalGain: 20, outputCoupling: 90, NA: 0.075 },
  results: ["outputPower", "opticalEfficiency", "optimumCoupling", "fractionOfOptimum", "V"],
  steps(c) {
    return [
      `Above threshold the laser turns 75 % of the pump into light: 0.75 × (50 − 2) W = ${c.output("outputPower")}, or ${c.output("opticalEfficiency")} overall.`,
      `The best coupler would pass ${c.output("optimumCoupling")}. The curve is flat, though, and 90 % still gives ${c.output("fractionOfOptimum")} of the best output.`,
      "The high transmission also keeps the power inside the fibre low, which helps against nonlinear effects.",
      `With V = ${c.output("V")}, below 2.405, the core carries a single mode, ${c.output("modeFieldDiameter")} wide.`,
    ];
  },
  check(c) {
    const needed = (10 + 0.5) / 2;
    const V = (Math.PI * 10 * 0.075) / 1.064;
    return {
      text:
        `Each photon loses energy: 976/1064 = ${c.value((100 * 976) / 1064, "%")} is the ceiling, and 75 % stays below it. To make up for the 10 dB of a 10 % reflection and 0.5 dB of loss per round trip, ` +
        `the fibre needs ${c.value(needed, "dB")} per pass, far less than its 20 dB. πdNA/λ gives V = ${c.value(V, "")}.`,
      pass: 75 < (100 * 976) / 1064 && needed < 20 && Math.abs(V / c.out("V") - 1) < 1e-3 && Math.abs(0.75 * 48 - c.out("outputPower")) < 1e-6,
    };
  },
});
