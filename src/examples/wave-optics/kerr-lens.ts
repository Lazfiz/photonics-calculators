import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/kerr-lens",
  title: "Kerr lens in a Ti:sapphire crystal",
  scenario:
    "Inside a mode-locked Ti:sapphire laser, pulses at 800 nm peak at 400 kW and are focused to a radius of 40 µm in a 2 mm crystal. " +
    "Is the lens they create strong enough to favour pulses over continuous light, and is the crystal still safe from self-focusing?",
  inputs: { beamWaist: 40, peakPower: 400 },
  results: ["focalLength", "peakIntensity", "powerRatio", "nonlinearPhase"],
  steps(c) {
    return [
      `The beam peaks at ${c.value(c.out("peakIntensity") / 1e9, "GW/cm²")}. The index rises most in the middle, and the crystal becomes a lens with f = ${c.output("focalLength")}.`,
      "Continuous light of the same average power is about a hundred thousand times weaker and feels no lens. An aperture, or the pump spot itself, then passes the pulses better than the continuous light.",
      `The phase in the centre moves by ${c.output("nonlinearPhase")}, a small but sufficient effect on each pass.`,
      `The pulses carry ${c.output("powerRatio")} of the critical power of ${c.output("criticalPower")}. Below 1 the beam cannot collapse, however long the crystal.`,
    ];
  },
  check(c) {
    const I0 = (2 * 4e5) / (Math.PI * (40e-4) ** 2);
    const phase = ((2 * Math.PI) / 800e-7) * 3.2e-16 * I0 * 0.2;
    const k = (2 * Math.PI) / 800e-6;
    const f = (k * 0.04 ** 2) / (4 * phase);
    return {
      text:
        `2P/(πw²) = ${c.value(I0 / 1e9, "GW/cm²")}, and k₀n₂I₀L gives ${c.value(phase, "rad")}. Near the axis that phase falls off like that of a lens with ` +
        `f = k₀w²/(4φ) = ${c.value(f, "mm")}.`,
      pass: Math.abs(phase / c.out("nonlinearPhase") - 1) < 1e-3 && Math.abs(f / c.out("focalLength") - 1) < 1e-3,
    };
  },
});
