import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-coupler",
  title: "Monitor tap in a 10 mW fibre line",
  scenario:
    "A fused coupler should branch off a few percent of a 10 dBm signal at 1550 nm for a power monitor. Two standard cores run side by side, 12 µm apart, over 0.29 mm. " +
    "What does the monitor get, and does it depend on the wavelength?",
  inputs: { couplingLength: 0.29, coreSpacing: 12, inputPower: 10 },
  results: [["couplingRatio", 3], "coupledPower", "throughPower", "kappaSlope"],
  steps(c) {
    return [
      `Light leaks from core to core at a rate of ${c.output("kappa")}. After 0.29 mm ${c.output("couplingRatio")} has crossed over.`,
      `The monitor receives ${c.output("coupledPower")}, or ${c.value(10 ** (c.out("coupledPower") / 10), "mW")}, and the line keeps ${c.output("throughPower")}.`,
      `The rate rises by ${c.output("kappaSlope")}, and the coupled share twice as fast. Over the 35 nm of the C band the monitor reading drifts by about ${c.value(2 * 35 * c.out("kappaSlope"), "%", 2)}.`,
      `The spacing is critical: the rate falls steeply with distance. An equal split would take ${c.output("length5050")}, and couplers are therefore stopped by watching the power while they are pulled.`,
    ];
  },
  check(c) {
    const share = Math.sin(c.out("kappa") * 0.29) ** 2;
    const sum = 10 ** (c.out("coupledPower") / 10) + 10 ** (c.out("throughPower") / 10);
    return {
      text:
        `sin²(κL) with κL = ${c.value(c.out("kappa") * 0.29, "")} is ${c.value(100 * share, "%")}. Both ports together carry ${c.value(sum, "mW")} of the 10 mW, the 0.1 dB of loss below it.`,
      pass: Math.abs((100 * share) / c.out("couplingRatio") - 1) < 1e-3 && Math.abs(10 * Math.log10(sum) - 9.9) < 1e-3,
    };
  },
});
