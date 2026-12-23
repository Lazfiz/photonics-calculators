import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/avalanche-gain",
  title: "Silicon APD biased 4 V below breakdown",
  scenario:
    "A silicon avalanche photodiode breaks down at 200 V and is run at 196 V. Its gain follows Miller's formula with an exponent of 3, and its ionization ratio is 0.02. " +
    "How large is the gain, and how carefully must the voltage be held?",
  inputs: { breakdownVoltage: 200, biasVoltage: 196 },
  results: ["gain", "excessNoise", "noiseCurrentGain"],
  steps(c) {
    const at = (v: number) => 1 / (1 - (v / 200) ** 3);
    return [
      `The gain is M = 1/(1 − (V/V_br)ⁿ) = ${c.output("gain")}.`,
      `The multiplication adds noise by a factor of ${c.output("excessNoise")} in power. The signal grows ${c.value(c.out("gain"), "")} times and the shot noise ${c.output("noiseCurrentGain")} times.`,
      "This pays off as long as the amplifier behind the diode is noisier than the multiplied shot noise.",
      `One volt more gives a gain of ${c.value(at(197), "")}, one volt less ${c.value(at(195), "")}. Breakdown also moves with temperature, so the bias supply has to follow it.`,
    ];
  },
  check(c) {
    const M = c.out("gain");
    const F = 0.02 * M + 0.98 * (2 - 1 / M);
    const near = 200 / (3 * 4);
    return {
      text:
        `Close to breakdown the gain is about V_br/(n · ΔV) = 200/(3 × 4) = ${c.value(near, "")}. McIntyre's formula kM + (1 − k)(2 − 1/M) gives ${c.value(F, "")} for the noise, ` +
        "just above the value of 2 for a perfect diode with high gain.",
      pass: Math.abs(near / M - 1) < 0.03 && Math.abs(F / c.out("excessNoise") - 1) < 1e-6,
    };
  },
});
