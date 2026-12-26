import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/self-phase-modulation",
  title: "Does a thin lens change a femtosecond pulse?",
  scenario:
    "Pulses of 100 nJ and 100 fs at 800 nm pass a 2 mm thick fused silica lens, where the beam has a radius of 20 µm. " +
    "Does the intensity in the glass alter the spectrum?",
  inputs: { pulseEnergy: 100, beamWaist: 20, n2: 2.4, n0: 1.45, mediumLength: 2 },
  results: ["peakPower", "peakPhase", "rmsBroadening", "maxWavelengthShift", "criticalPower"],
  steps(c) {
    return [
      `The pulse reaches a peak power of ${c.output("peakPower")}. In the small beam this raises the index of the glass for a moment.`,
      `The middle of the pulse is delayed by up to ${c.output("peakPhase")}. New colours appear, up to ${c.output("maxWavelengthShift")} from the centre.`,
      `The spectrum becomes ${c.output("rmsBroadening")} times as wide. That is a small change. A phase of about 1 rad or more would clearly distort the pulse.`,
      `The peak power stays below the ${c.output("criticalPower")} at which the beam would collapse on itself. A beam twice as wide in the glass would cut the phase to a quarter.`,
    ];
  },
  check(c) {
    const P = (2 * Math.sqrt(Math.LN2 / Math.PI) * 100e-9) / 100e-15;
    const I = (2 * P) / (Math.PI * 20e-6 ** 2);
    const phi = ((2 * Math.PI) / 800e-9) * 2.4e-20 * I * 2e-3;
    const b = Math.sqrt(1 + (4 * phi ** 2) / (3 * Math.sqrt(3)));
    return {
      text:
        `Peak power is 0.94 × energy/duration = ${c.value(P / 1e6, "MW")}. On a spot of 20 µm that is ${c.value(I, "W/m²")}, and 2πn₂IL/λ = ${c.value(phi, "rad")}. ` +
        `For a Gaussian pulse √(1 + 4φ²/(3√3)) gives a broadening of ${c.value(b, "")}.`,
      pass: Math.abs(phi / c.out("peakPhase") - 1) < 1e-3 && Math.abs(b / c.out("rmsBroadening") - 1) < 1e-3,
    };
  },
});
