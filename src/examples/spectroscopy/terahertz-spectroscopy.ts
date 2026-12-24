import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/terahertz-spectroscopy",
  title: "Water film in a terahertz beam",
  scenario:
    "A terahertz spectrometer sends its pulses through a film of water, 0.2 mm thick and at 20 °C. The reading is taken at 0.5 THz. The instrument has 60 dB of dynamic range. " +
    "Does enough of the signal get through?",
  inputs: { model: "water", freq: 0.5, freqEnd: 1, thicknessMm: 0.2, dynamicRangeDb: 60 },
  results: ["n", "alpha", "transmission", "delay", "alphaMax"],
  steps(c) {
    return [
      `Water absorbs ${c.output("alpha")} at 0.5 THz. Of the power ${c.output("transmission")} comes through 0.2 mm, reflections at both faces included.`,
      `The pulse arrives ${c.output("delay")} late, because water has an index of ${c.output("n")} here. The delay alone already measures the thickness.`,
      `With 60 dB the instrument could follow an absorption of up to ${c.output("alphaMax")} in this layer, so there is a wide margin.`,
      "Water in the air also has sharp absorption lines in this range. The beam path is therefore flushed with dry air or nitrogen.",
    ];
  },
  check(c) {
    const n = c.out("n"), kappa = c.out("kappa");
    const inside = Math.exp(-c.out("alpha") * 0.02);
    const faces = (16 * (n ** 2 + kappa ** 2)) / ((n + 1) ** 2 + kappa ** 2) ** 2;
    return {
      text:
        `The absorption alone leaves e^(−αd) = ${c.value(100 * inside, "%")}, and the two faces pass ${c.value(100 * faces, "%")}. Their product is ${c.value(100 * inside * faces, "%")}. ` +
        `The delay is (n − 1)d/c = ${c.value((((n - 1) * 0.2e-3) / c0) * 1e12, "ps")}.`,
      pass: Math.abs((100 * inside * faces) / c.out("transmission") - 1) < 0.01 && Math.abs((((n - 1) * 0.2e-3) / c0) * 1e12 / c.out("delay") - 1) < 1e-3,
    };
  },
});
