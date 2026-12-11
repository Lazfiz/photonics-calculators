import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/spad-dead-time",
  title: "Dead-time losses of a SPAD at 20 million counts per second",
  scenario:
    "A single-photon avalanche diode with a 22 ns dead time is hit by 20 million detectable photons per second. It " +
    "behaves non-paralyzably: a photon during the dead time is lost but doesn't extend it. How many counts does it " +
    "record, and up to what rate does it stay within 10 % of the truth?",
  inputs: { deadTime: 22, trueRate: 20, mode: "nonparalyzable" },
  results: ["measuredRate", "countLoss", "correctionFactor", "rateAtTenPercentLoss"],
  steps(c) {
    return [
      `Each count blinds the detector for 22 ns, so it records m = n/(1 + nτ) = ${c.output("measuredRate")}.`,
      `It is dead ${c.output("countLoss")} of the time; multiply the recorded rate by ${c.output("correctionFactor")} ` +
        "to get the true rate back.",
      `The loss stays below 10 % up to ${c.output("rateAtTenPercentLoss")}. Above that, the correction grows fast and ` +
        "depends on knowing the dead time well.",
    ];
  },
  check(c) {
    const n = (c.inputs.trueRate as number) * 1e6;
    const tau = (c.inputs.deadTime as number) * 1e-9;
    const m = n / (1 + n * tau) / 1e6;
    const n10 = 1 / (9 * tau) / 1e6;
    return {
      text:
        `20 × 10⁶/(1 + 20 × 10⁶ × 22 ns) = ${c.value(m, "Mcps", 4)}. A 10 % loss means nτ = 1/9, so n = 1/(9τ) = ` +
        `${c.value(n10, "Mcps")}.`,
      pass: Math.abs(m / c.out("measuredRate") - 1) < 1e-9 && Math.abs(n10 / c.out("rateAtTenPercentLoss") - 1) < 1e-9,
    };
  },
});
