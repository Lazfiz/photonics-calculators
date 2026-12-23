import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/photon-counting",
  title: "Counting losses at two million photons per second",
  scenario:
    "A photon counter with 45 ns of dead time records fluorescence for 0.1 s. Two million detectable photons arrive per second. How " +
    "far off is the reading, and how exact is it after correction?",
  inputs: { meanCounts: 200000, deadTime: 45, countRate: 2e6, integrationTime: 0.1 },
  results: ["recordedRate", "countLoss", "correctedSnr", "snr"],
  steps(c) {
    return [
      `After each count the detector is blind for 45 ns. It records R/(1 + Rτ) = ${c.output("recordedRate")}, ${c.output("countLoss")} too few.`,
      "The loss is systematic, so it can be corrected: R = m/(1 − mτ).",
      `What remains is chance. An ideal counter would reach a signal-to-noise ratio of √μ = ${c.output("snr")}; this one reaches ` +
        `${c.output("correctedSnr")} after correction.`,
      `Uncorrected, the error of ${c.output("countLoss")} would be ${c.value((c.out("countLoss") / 100) * c.out("correctedSnr"), "", 2)} times larger than the ` +
        "statistical one.",
    ];
  },
  check(c) {
    const m = c.out("recordedRate");
    const blind = m * 45e-9;
    const back = m / (1 - blind);
    return {
      text:
        `In one second the counter is blind ${c.value(m, "times")} for 45 ns, ${c.value(100 * blind, "%")} of the time, which is the share it misses. The ` +
        `correction returns ${c.value(back, "counts/s")}.`,
      pass: Math.abs(100 * blind - c.out("countLoss")) < 1e-6 && Math.abs(back / 2e6 - 1) < 1e-9,
    };
  },
});
