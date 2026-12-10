import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/mode-field-diameter",
  title: "Mode field diameter of a standard single-mode fibre at 1550 nm",
  scenario:
    "A lens that couples a laser into a standard single-mode fibre has to match the fibre's mode at 1550 nm. The fibre " +
    "is modelled as step-index, with a 4.1 µm core radius, NA 0.1246 and a core index of 1.4494.",
  inputs: { wavelength: 1550, coreRadius: 4.1, na: 0.1246, coreIndex: 1.4494, elastoOptic: 1 },
  results: ["V", "mfdPII", "mfdFit", "aeff"],
  steps(c) {
    return [
      `The normalised frequency is V = 2π a NA/λ = ${c.output("V")}, under 2.405, so only LP01 is guided ` +
        `(the LP11 cutoff is ${c.output("cutoff")}).`,
      `The Petermann II definition, which fibre datasheets use, gives a mode field diameter of ${c.output("mfdPII")}.`,
      `Marcuse's Gaussian fit, w/a = 0.65 + 1.619 V^(−3/2) + 2.879 V^(−6), gives ${c.output("mfdFit")}. That is the ` +
        "Gaussian beam waist to design the coupling lens for.",
      `The effective area π w² of the fit is ${c.output("aeff")}, the figure used for nonlinear effects.`,
    ];
  },
  check(c) {
    const V = c.out("V");
    const a = c.inputs.coreRadius as number;
    const w = a * (0.65 + 1.619 * V ** -1.5 + 2.879 * V ** -6);
    return {
      text:
        `Marcuse's formula at V = ${c.output("V")}: 2 × ${c.input("coreRadius")} × (0.65 + 1.619 V^(−3/2) + 2.879 V^(−6)) = ` +
        `${c.value(2 * w, "µm")}, and π × (${c.value(w, "µm")})² = ${c.value(Math.PI * w * w, "µm²")}.`,
      pass: Math.abs((2 * w) / c.out("mfdFit") - 1) < 1e-6 && Math.abs((Math.PI * w * w) / c.out("aeff") - 1) < 1e-6,
    };
  },
});
