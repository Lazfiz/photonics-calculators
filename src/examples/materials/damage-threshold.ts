import { defineExample } from "../types";

export default defineExample({
  href: "/materials/damage-threshold",
  title: "Will a 20 ns-rated mirror survive 8 ns pulses?",
  scenario:
    "A dielectric 1064 nm mirror is rated at 15 J/cm² for 20 ns pulses. A Q-switched Nd:YAG laser gives 400 mJ in 8 ns " +
    "with a 4 mm (1/e²) beam on the mirror. The rating has to be scaled to the shorter pulse before it can be compared.",
  inputs: { fRef: 15, tauRef: 20, tau: 8, exponent: 0.5, energy: 0.4, diameter: 4 },
  results: ["lidt", "peakFluence", "margin"],
  steps(c) {
    return [
      "For nanosecond pulses on dielectric coatings, damage is mostly thermal, and the threshold fluence scales close to " +
        `the square root of the pulse length: F = F_ref (τ / τ_ref)^0.5 = ${c.output("lidt")} at ${c.input("tau")}.`,
      "A Gaussian beam peaks at twice its average fluence: F_peak = 2E / (πw²) = " +
        `${c.output("peakFluence")} for ${c.input("energy")} in a ${c.input("diameter")} beam.`,
      `The threshold is ${c.output("margin")} times the peak fluence. That is above 1, but under the factor of 2 often ` +
        "kept to allow for hot spots and coating variation.",
    ];
  },
  check(c) {
    const w = (c.inputs.diameter as number) / 20; // cm
    const peak = (2 * (c.inputs.energy as number)) / (Math.PI * w * w);
    const atRated = c.out("lidt") / Math.sqrt((c.inputs.tau as number) / (c.inputs.tauRef as number));
    return {
      text:
        `Back-scaling the threshold to 20 ns returns the rated ${c.value(atRated, "J/cm²")}, and 2E/(πw²) with w = 0.2 cm ` +
        `gives ${c.value(peak, "J/cm²")}. The shorter pulse cuts the usable threshold by √(20/8) = ${c.value(Math.sqrt(2.5), "")}.`,
      pass: Math.abs(atRated - (c.inputs.fRef as number)) < 1e-9 && Math.abs(peak / c.out("peakFluence") - 1) < 1e-9,
    };
  },
});
