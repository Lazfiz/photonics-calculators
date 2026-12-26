import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polarizer-types",
  title: "Plate or cube for a 1 W laser?",
  scenario:
    "A polarized 1064 nm laser with 1 W needs a clean-up polarizer. No more than 0.5 mW of the wrong polarization may remain. A coated plate and a beam splitter cube are on the shelf. " +
    "Which one does the job?",
  inputs: { inputPower: 1000, wavelength: 1064 },
  results: ["plate:out", "plate:leak", "pbs-cube:out", "pbs-cube:leak"],
  steps(c) {
    return [
      `The plate passes at least ${c.output("plate:out")} and has an extinction ratio of ${c.output("plate:erDb")}. If it is turned to block the beam, at most ${c.output("plate:leak")} get through.`,
      `The cube passes at least ${c.output("pbs-cube:out")} with ${c.output("pbs-cube:erDb")}. It leaks up to ${c.output("pbs-cube:leak")}, more than the 0.5 mW allowed.`,
      "The plate does the job. It has to stand at the angle it was made for, and it shifts the beam sideways a little.",
      "These are guaranteed values of one product line for each type. Other makers differ, so the data sheet of the actual part decides, also for the power it withstands.",
    ];
  },
  check(c) {
    const plate = (1000 * 0.95) / 10 ** (40 / 10), cube = (1000 * 0.9) / 10 ** (30 / 10);
    return {
      text: `40 dB is a factor of 10 000 and 30 dB a factor of 1000. 950 mW/10 000 = ${c.value(plate, "mW")} and 900 mW/1000 = ${c.value(cube, "mW")}.`,
      pass: Math.abs(plate / c.out("plate:leak") - 1) < 1e-6 && Math.abs(cube / c.out("pbs-cube:leak") - 1) < 1e-6,
    };
  },
});
