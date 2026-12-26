import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/sum-frequency-microscopy",
  title: "Sum-frequency signal from a thin film",
  scenario:
    "A 300 nm thin film without inversion symmetry is scanned with two overlapping pulsed beams of 1040 nm and 920 nm, 30 mW each, at NA 0.6. " +
    "Where does the signal appear, and does it go forward or backward?",
  inputs: { lambda1: 1040, lambda2: 920, na: 0.6, power1: 30, power2: 30, thickness: 0.3 },
  results: ["sfgWavelength", "lateral", "forwardCoherenceLength", "backwardCoherenceLength", "power"],
  steps(c) {
    return [
      `The photon energies add up, and the signal appears at ${c.output("sfgWavelength")}. A short-pass filter separates it from both beams.`,
      `The film is much thinner than the forward coherence length of ${c.output("forwardCoherenceLength")}. All layers add up in step, and the signal grows with the square of the thickness.`,
      `Backwards the coherence length is only ${c.output("backwardCoherenceLength")}. Layers cancel each other there, so the detector belongs behind the sample.`,
      `For a nonlinear coefficient of 1 pm/V the forward signal is ${c.value(c.out("power") / 1e3, "nW")}. It scales with the square of that coefficient, which is often known only roughly.`,
    ];
  },
  check(c) {
    const lambda = 1 / (1 / 1040 + 1 / 920);
    const rate = (c.out("power") * 1e-12 * lambda * 1e-9) / (h * c0);
    const w = 1 / Math.hypot(1 / c.out("w1"), 1 / c.out("w2"));
    return {
      text:
        `1/λ₃ = 1/1040 + 1/920 gives ${c.value(lambda, "nm")}. At that photon energy the power is ${c.value(rate, "photons per second")}. ` +
        `The product of the two spots has a width of √(2 ln 2) w = ${c.value(Math.sqrt(2 * Math.LN2) * w * 1e3, "nm")}.`,
      pass:
        Math.abs(lambda / c.out("sfgWavelength") - 1) < 1e-6 && Math.abs(rate / c.out("photonRate") - 1) < 1e-6 &&
        Math.abs((Math.sqrt(2 * Math.LN2) * w * 1e3) / c.out("lateral") - 1) < 1e-3,
    };
  },
});
