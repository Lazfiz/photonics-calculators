import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/v-number",
  title: "Is a 4.1 µm, NA 0.12 fibre single-mode at 1310 nm?",
  scenario:
    "A step-index fibre has a 4.1 µm core radius and an NA of 0.12. It is meant for a 1310 nm link, and the question " +
    "is whether it carries only the fundamental mode there.",
  inputs: { coreRadius: 4.1, wavelength: 1310, na: 0.12, inputMode: "na" },
  results: ["V", "cutoff", ["lpModes", 1]],
  steps(c) {
    return [
      `The normalised frequency is V = 2π a NA / λ = 2π × ${c.input("coreRadius")} × ${c.input("na")} / ${c.input("wavelength")} = ` +
        `${c.output("V")}.`,
      "The second mode, LP11, is guided once V passes 2.405, the first zero of the Bessel function J₀. That happens below " +
        `the cutoff wavelength λ_c = 2π a NA / 2.405 = ${c.output("cutoff")}.`,
      `At ${c.input("wavelength")} V is under 2.405, so ${c.output("lpModes", 1)} LP mode is guided: LP01, in two polarisations.`,
    ];
  },
  check(c) {
    const cut = c.out("cutoff");
    const lambda = c.inputs.wavelength as number;
    return {
      text:
        `V < 2.405 and λ > λ_c say the same thing: ${c.input("wavelength")} is ${c.value(lambda - cut, "nm")} above the cutoff. ` +
        "The margin is small: a source at 1271 nm, the lowest CWDM channel, would sit below the cutoff, where LP11 is guided too.",
      pass: c.out("V") < 2.405 && lambda > cut && Math.abs((c.out("V") * lambda) / 2.405 / cut - 1) < 1e-3,
    };
  },
});
