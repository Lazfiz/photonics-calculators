import { sigma_SB } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/emissivity-control",
  title: "The silver layer in a vacuum flask",
  scenario:
    "A glass vacuum flask holds tea at 90 °C. The vacuum stops heat conduction, but the hot glass still radiates. The makers put 100 nm of silver on the glass. " +
    "How much heat radiation does that stop?",
  inputs: { sub: "dielectric", film: "Ag", filmThick: 100, coatThick: 0, temp: 363 },
  results: ["epsBare", "eps", "emittedBare", "emitted"],
  steps(c) {
    return [
      `Bare glass radiates almost like a black body, with an emittance of ${c.output("epsBare")}. At 90 °C it gives off ${c.output("emittedBare")}.`,
      `With silver the emittance falls to ${c.output("eps")} and the radiation to ${c.output("emitted")}, ${c.value(c.out("emittedBare") / c.out("emitted"), "times")} less.`,
      "Silver reflects heat radiation almost completely, and what reflects well radiates poorly. In a flask it also has to stay in the vacuum, because in air it would tarnish.",
      "The value holds for very pure, smooth silver at right angles to the surface. A real flask loses more, mostly through its neck and stopper.",
    ];
  },
  check(c) {
    const black = sigma_SB * 363 ** 4;
    const glass = 1 - ((1.52 - 1) / (1.52 + 1)) ** 2;
    return {
      text:
        `A black body at 363 K radiates σT⁴ = ${c.value(black, "W/m²")}. Glass with n = 1.52 reflects ((n − 1)/(n + 1))² and so radiates ${c.value(100 * glass, "%")} of that. ` +
        `Within 2.5–50 µm, which holds ${c.output("bandFraction")}, this makes ${c.value((glass * black * c.out("bandFraction")) / 100, "W/m²")}.`,
      pass: Math.abs((glass * black * c.out("bandFraction")) / 100 / c.out("emittedBare") - 1) < 1e-3,
    };
  },
});
