import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/q-switched-laser",
  title: "Pulse energy of a small Q-switched Nd:YAG laser",
  scenario:
    "An Nd:YAG laser stores energy while its cavity is blocked and lets it go in one pulse, 1000 times a second. The pump builds up three times the " +
    "threshold inversion in a 1 mm beam, and the output mirror reflects 70 %. A meter reads 2.5 mJ and 16 ns per pulse. Is that what to expect?",
  inputs: { repRate: 1, pulseEnergy: 2.5, pulseWidth: 16, inversionRatio: 3, modeDiameter: 1, R_oc: 0.7, internalLoss: 2, cavityLength: 300 },
  results: ["pulseEnergy", "pulseWidthFwhm", "cavityPeakPower", "optimumReflectance"],
  steps(c) {
    return [
      `Light leaves the cavity with a lifetime of ${c.output("photonLifetime")}. The pulse uses up ${c.output("extraction")} of the stored inversion within a few of these.`,
      `The model gives ${c.output("pulseEnergy")} in ${c.output("pulseWidthFwhm")}, a peak of ${c.output("cavityPeakPower")}.`,
      `The measured pulse holds ${c.value((100 * 2.5) / c.out("pulseEnergy"), "%", 2)} of that energy, with a peak of ${c.output("measuredPeakPower")}. The laser is in order.`,
      `The best mirror for this pumping reflects ${c.value(100 * c.out("optimumReflectance"), "%", 2)}, but would gain under 1 % of energy.`,
      `The output carries ${c.output("fluence")}. Behind the 70 % mirror the light is 1/(1 − R) times stronger, ${c.value(c.out("fluence") / 0.3, "J/cm²")}, and the coatings have to stand that.`,
    ];
  },
  check(c) {
    // Extraction: 1 − η = exp(−rη), solved here by iteration.
    let eta = 0.9;
    for (let i = 0; i < 100; i++) eta = 1 - Math.exp(-3 * eta);
    const saturation = (h * c0) / 1064e-9 / (2 * 2.8e-23) / 1e4;
    const fluence = saturation * Math.log(1 / 0.7) * 3 * eta;
    const energy = fluence * Math.PI * 0.05 ** 2 * 1e3;
    return {
      text:
        `From the rate equations the used share solves 1 − η = e^(−3η), so η = ${c.value(100 * eta, "%")}. The output fluence hν/(2σ)·ln(1/R)·3η is then ` +
        `${c.value(fluence, "J/cm²")}, and over the 1 mm beam that is ${c.value(energy, "mJ")}.`,
      pass: Math.abs(100 * eta / c.out("extraction") - 1) < 1e-6 && Math.abs(energy / c.out("pulseEnergy") - 1) < 1e-3 &&
        c.out("optimumEnergy") / c.out("pulseEnergy") < 1.01,
    };
  },
});
