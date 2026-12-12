import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/afterpulsing",
  title: "Afterpulsing of a SPAD at 1 Mcps",
  scenario:
    "A single-photon avalanche diode has one trap level with a 20 ns lifetime that would cause an afterpulse 5 % of the " +
    "time if the diode were re-armed at once. The hold-off is 50 ns and the true photon rate is 1 Mcps. How many of " +
    "the counts are false?",
  inputs: { trapLifetime: 20, trapEfficiency: 0.05, trapEfficiency2: 0, deadTime: 50, countRate: 1e6 },
  results: ["afterpulseProbability", "afterpulseRate", "recordedRate", "trap1Released"],
  steps(c) {
    return [
      "Each avalanche fills traps that release their carriers over about 20 ns. A carrier released after the diode " +
        "is re-armed can start a new, false avalanche.",
      `The 50 ns hold-off is 2.5 trap lifetimes, so ${c.output("trap1Released")} of the trapped carriers are released ` +
        `while the diode is off. The afterpulse probability drops from 5 % to ${c.output("afterpulseProbability")}.`,
      `Dead time also loses counts: the diode records ${c.output("recordedRate")} of the 1 Mcps. Of these, ` +
        `${c.output("afterpulseRate")} are afterpulses, more than the dark count rate of many SPADs.`,
    ];
  },
  check(c) {
    const td = (c.inputs.deadTime as number) * 1e-9;
    const tau = (c.inputs.trapLifetime as number) * 1e-9;
    const rate = c.inputs.countRate as number;
    const p = (c.inputs.trapEfficiency as number) * Math.exp(-td / tau);
    const recorded = rate / (1 + rate * td);
    return {
      text:
        `0.05 × e^(−50/20) = ${c.value(p * 100, "%", 4)}; 1 Mcps/(1 + 1 Mcps × 50 ns) = ${c.value(recorded, "cps", 4)}; ` +
        `the product is ${c.value(recorded * p, "cps", 4)}.`,
      pass:
        Math.abs((p * 100) / c.out("afterpulseProbability") - 1) < 1e-9 &&
        Math.abs(recorded / 1e6 / c.out("recordedRate") - 1) < 1e-9 &&
        Math.abs((recorded * p) / c.out("afterpulseRate") - 1) < 1e-9,
    };
  },
});
