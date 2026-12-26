import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/d-shaped-fiber",
  title: "A polished fibre as a sugar sensor",
  scenario:
    "A standard single-mode fibre is polished on one side until the flat lies 8.5 µm from the core centre. The flat dips into a sugar solution with a refractive index of 1.34. " +
    "How strongly does the light feel the liquid at 1550 nm?",
  inputs: { flatDepth: 8.5, wavelength: 1550, n_ext: 1.34 },
  results: ["eta", "dNeff", "sensitivity"],
  steps(c) {
    return [
      `The mode reaches a little past the core. Only ${c.output("eta")} of its power travels beyond the flat, in the liquid.`,
      `If the index of the liquid changes, the index of the mode follows with a factor of ${c.output("sensitivity")}. That is a weak lever.`,
      `A Bragg grating in the core would turn a liquid change of 0.01 into a wavelength shift of ${c.value((1550e3 * 0.01 * c.out("sensitivity")) / c.out("nEff"), "pm")}. Good instruments resolve about 1 pm.`,
      "Polishing closer to the core raises the sensitivity steeply, and with it the loss and the risk of breaking the fibre. Closer in, this first-order model becomes too rough, and the page says so.",
    ];
  },
  check(c) {
    const s = (1.34 / c.out("nEff")) * (c.out("eta") / 100);
    const shift = ((1.34 ** 2 - 1.444 ** 2) / (2 * c.out("nEff"))) * (c.out("eta") / 100);
    return {
      text:
        `The sensitivity is the share of power in the liquid times n_ext/n_eff: ${c.value(s, "")}. ` +
        `Replacing the glass by the liquid there shifts the mode index by (n_ext² − n₂²)/(2n_eff) times the same share, ${c.value(shift, "")}.`,
      pass: Math.abs(s / c.out("sensitivity") - 1) < 1e-3 && Math.abs(shift / c.out("dNeff") - 1) < 1e-3,
    };
  },
});
