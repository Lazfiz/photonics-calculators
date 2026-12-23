import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-characterization",
  title: "Single-mode fibre for a 1064 nm laser",
  scenario:
    "A 1064 nm laser needs a single-mode delivery fibre. One candidate has a 5.3 µm core and an index step from 1.4496 to 1.4564. " +
    "Is it single-mode at 1064 nm, and which spot must the coupling lens make?",
  inputs: { wavelength: 1064, coreIndex: 1.4564, claddingIndex: 1.4496, coreRadius: 2.65 },
  results: ["V", "cutoff", "NA", "mfd", "aeff"],
  steps(c) {
    return [
      `The index step gives a numerical aperture of √(n₁² − n₂²) = ${c.output("NA")}.`,
      `With the 2.65 µm core radius V is ${c.output("V")}, below 2.405. A second mode would only appear below ${c.output("cutoff")}, so the fibre is single-mode at 1064 nm.`,
      `The mode is ${c.output("mfd")} wide, more than the core: ${c.output("confinement")} of the power runs inside it. The lens has to focus to this diameter, not to 5.3 µm.`,
      `The small area of ${c.output("aeff")} raises the intensity. For pulses with kilowatt peaks a fibre with a larger mode is the better choice.`,
    ];
  },
  check(c) {
    const V = 2.2;
    const w = 2.65 * (0.65 + 1.619 / V ** 1.5 + 2.879 / V ** 6);
    const inside = 100 * (1 - Math.exp((-2 * 2.65 ** 2) / (c.out("mfd") / 2) ** 2));
    return {
      text:
        `Marcuse's formula at V = 2.2 gives a mode radius of ${c.value(w, "µm")}, so ${c.value(2 * w, "µm")} across. A Gaussian of that width holds ${c.value(inside, "%")} of its power ` +
        "within the core, close to the exact figure. The cutoff is also 1064 nm × V/2.405.",
      pass: Math.abs((2 * w) / c.out("mfd") - 1) < 0.002 && Math.abs(inside - c.out("confinement")) < 3 && Math.abs((1064 * c.out("V")) / 2.405 / c.out("cutoff") - 1) < 1e-3,
    };
  },
});
