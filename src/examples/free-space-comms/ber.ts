import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/ber",
  title: "Photons per bit for a photon-counting receiver",
  scenario:
    "A photon-counting receiver detects on–off keyed pulses. Stray light and dark counts add one count per bit slot on average. The " +
    "link delivers 16 detected photons per bit. Is that enough for one error in 10⁹ bits?",
  inputs: { modulation: "OOK", photons: 16, darkCount: 1 },
  results: ["berOok", ["ookThreshold", 1], "requiredOok1e9", "requiredOok1e6"],
  steps(c) {
    return [
      `Only the ones carry light, so each of them brings ${c.output("pulsePhotons")} photons.`,
      `The receiver decides for a one from ${c.output("ookThreshold", 1)} on. Fewer are taken for background.`,
      `The error rate is ${c.output("berOok")}. One in 10⁹ needs ${c.output("requiredOok1e9")} photons per bit, so the link falls short.`,
      `It does meet 10⁻⁶, which takes ${c.output("requiredOok1e6")}. Error correction can do the rest.`,
    ];
  },
  check(c) {
    const poisson = (mean: number, k: number) => {
      let p = Math.exp(-mean);
      for (let i = 1; i <= k; i++) p *= mean / i;
      return p;
    };
    const k0 = c.out("ookThreshold"), b = c.inputs.darkCount as number, s = 2 * (c.inputs.photons as number) + b;
    let miss = 0, alarm = 0;
    for (let k = 0; k < k0; k++) miss += poisson(s, k);
    for (let k = k0; k < 60; k++) alarm += poisson(b, k);
    const limit = -Math.log(2e-9) / 2;
    return {
      text:
        `Adding up the Poisson probabilities, a one is missed with ${c.value(miss, "", 2)} and a zero misread with ${c.value(alarm, "", 2)}. Half of ` +
        `each makes ${c.value((miss + alarm) / 2, "")}. Without background ${c.value(limit, "photons")} per bit would do for 10⁻⁹, the quantum limit.`,
      pass: Math.abs((miss + alarm) / 2 / c.out("berOok") - 1) < 1e-6 && c.out("requiredOok1e9") > limit,
    };
  },
});
