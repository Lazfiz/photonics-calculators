import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/three-photon-microscopy",
  title: "One millimetre deep into the cortex",
  scenario:
    "A three-photon microscope at 1300 nm looks for neurons 1 mm below the surface. The laser sends 20 mW at 0.4 MHz in 50 fs pulses into the tissue, whose scattering length is about 300 µm. " +
    "How much of each pulse reaches the focus?",
  inputs: { wavelength: 1300, na: 1, avgPower: 20, repRate: 0.4, pulseWidth: 50, depth: 1000, scatteringCoeff: 33 },
  results: ["pulseEnergy", "ballisticPower", "relativeSignal", "lateral3", "axial3"],
  steps(c) {
    const left = c.out("ballisticPower") / 20;
    return [
      `Each pulse enters the tissue with ${c.output("pulseEnergy")}. At 1 mm ${c.value(100 * left, "%")} of it arrives unscattered, ${c.value(left * c.out("pulseEnergy"), "nJ")}.`,
      `The signal follows the third power of that. At the same laser power it is ${c.output("relativeSignal")} of the signal at the surface.`,
      `This is why the pulse rate is low. At 80 MHz the same average power would give pulses 200 times weaker and a signal per second ${c.value(200 ** 2, "times", 1)} smaller.`,
      `The focus measures ${c.output("lateral3")} by ${c.output("axial3")}. Light outside the focus hardly excites anything, so the image stays dark around the cells even at this depth.`,
    ];
  },
  check(c) {
    const left = Math.exp(-3.3);
    return {
      text:
        `1 mm at 33 per cm is 3.3 scattering lengths, and e^(−3.3) = ${c.value(100 * left, "%")}. The third power is e^(−9.9) = ${c.value(left ** 3, "")}. ` +
        `20 mW at 0.4 MHz are ${c.value(20 / 0.4, "nJ")} per pulse.`,
      pass: Math.abs((20 * left) / c.out("ballisticPower") - 1) < 1e-6 && Math.abs(left ** 3 / c.out("relativeSignal") - 1) < 1e-6 && Math.abs(50 / c.out("pulseEnergy") - 1) < 1e-9,
    };
  },
});
