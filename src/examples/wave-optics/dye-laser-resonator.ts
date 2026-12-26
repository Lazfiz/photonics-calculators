import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/dye-laser-resonator",
  title: "Does a faster dye jet give more power?",
  scenario:
    "A rhodamine 6G laser at 590 nm is pumped with 5 W at 532 nm. Its dye jet flows at 10 m/s. Molecules caught in the triplet state absorb the laser light, " +
    "and the flow is meant to carry them away. Would a faster jet help?",
  inputs: { wavelength: 590, pumpWavelength: 532, pump: 5, flowSpeed: 10 },
  results: ["tauEff", "gainLeft", "thresholdPower", "outputPower", "slopeEfficiency"],
  steps(c) {
    const crossing = (2 * c.out("waist")) / 10;
    return [
      `At 10 m/s the dye needs ${c.value(crossing, "µs")} to cross the spot. Dissolved oxygen ends the triplet state in 0.25 µs, long before that.`,
      `The flow therefore shortens the triplet lifetime only to ${c.output("tauEff")}. Triplet absorption leaves ${c.output("gainLeft")} of the gain, and a faster jet changes little.`,
      `Threshold is ${c.output("thresholdPower")}. Above it the output rises by ${c.output("slopeEfficiency")} of the pump power, which gives ${c.output("outputPower")} at 5 W.`,
      "The fast flow is still needed: it carries away the heat, which would otherwise disturb the jet. That effect is not part of this model.",
    ];
  },
  check(c) {
    const Isat = (h * c0) / (590e-9 * 1.1e-20 * 4.2e-9);
    const limit = (532 / 590) * (-Math.log(0.97) / (c.out("roundTripLoss") / 100)) * 100;
    return {
      text:
        `The saturation intensity from hc/(λσₑτ) is ${c.value(Isat / 1e7, "kW/cm²")}, as the page shows. ` +
        `The slope can't exceed the photon energy ratio times the coupler's share of the losses, ${c.value(limit, "%")}. The spots overlap only partly and triplets absorb, so it stays below that.`,
      pass: Math.abs(Isat / 1e7 / c.out("saturationIntensity") - 1) < 1e-6 && c.out("slopeEfficiency") < limit,
    };
  },
});
