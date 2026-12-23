import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/quantum-key-distribution",
  title: "Secret key over 100 km of fibre",
  scenario:
    "A decoy-state key link runs over 100 km of fibre with 0.21 dB/km. The receiver detects 4.5 % of the photons that arrive and clicks by itself in 1.7 of a million pulses. " +
    "The parameters are those of Ma et al. (Phys. Rev. A 72, 012326, 2005); the pulse rate is set to 1 GHz. How much key is left, and how far could it go?",
  inputs: { range: 100 },
  results: ["gain", "qber", "keyRate", "maxRange"],
  steps(c) {
    return [
      `The fibre loses ${c.output("lossDb")}. Together with the detector, one photon in ${c.value(1 / c.out("eta"), "")} is registered.`,
      `The pulses hold 0.48 photons on average, so ${c.value(c.out("gain") * 1e6, "in a million")} give a click. ${c.output("qber")} of the clicks carry the wrong bit.`,
      `Correcting those errors and removing what an eavesdropper could know leaves ${c.value(c.out("keyRate") / 1000, "kbit/s")} of the ${c.value(c.out("gain") * 1e6, "kHz")} of clicks.`,
      `With distance the clicks from light become rarer while the false ones stay. At ${c.output("maxRange")} no key is left, whatever the pulse rate.`,
    ];
  },
  check(c) {
    const eta = 10 ** (-0.21 * 100 / 10) * 0.045;
    const light = 1 - Math.exp(-0.48 * eta);
    const errors = (0.5 * 1.7e-6 + 0.033 * light) / (1.7e-6 + light);
    return {
      text:
        `The paper prints 142.05 km for the largest distance. By hand, 10^(−2.1) × 0.045 × 0.48 gives ${c.value(light * 1e6, "clicks")} per million pulses from light and 1.7 from noise. ` +
        `Half of the noise and 3.3 % of the light are wrong: ${c.value(100 * errors, "%")}.`,
      pass: Math.abs(c.out("maxRange") - 142.05) < 0.1 && Math.abs((100 * errors) / c.out("qber") - 1) < 1e-3,
    };
  },
});
