import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/double-refraction",
  title: "Calcite block that shifts one polarization by 4 mm",
  scenario:
    "An interferometer needs two parallel beams 4 mm apart from one 633 nm laser. A calcite block with its optic axis at 45° to the surface splits the beam by polarization. " +
    "Is 37 mm long enough?",
  inputs: { wavelength: 633, thickness: 37 },
  results: ["walkoff", "separation", "maxWalkoff", ["retardance", 4]],
  steps(c) {
    return [
      `Calcite has n_o = ${c.output("nOrdinary", 4)} and n_e = ${c.output("nExtraordinary", 4)} at 633 nm. The ordinary beam goes straight through.`,
      `The extraordinary beam leaves it by ${c.value(Math.abs(c.out("walkoff")), "°")} inside the crystal, although it enters straight on. After 37 mm the two are ` +
        `${c.output("separation")} apart, and they leave parallel.`,
      `No other cut does much better: the largest possible angle is ${c.output("maxWalkoff")}, with the axis at ${c.output("maxWalkoffTheta")}.`,
      `The two paths differ by ${c.value(Math.abs(c.out("retardance")), "waves", 4)}. If the beams are recombined, a second identical block has to cancel that.`,
    ];
  },
  check(c) {
    const o = c.out("nOrdinary") ** 2;
    const e = c.out("nExtraordinary") ** 2;
    const tan = (o - e) / (o + e);
    return {
      text:
        `At 45° the angle follows from tan ρ = (n_o² − n_e²)/(n_o² + n_e²) = ${c.value(tan, "")}. Times 37 mm that is ${c.value(37 * tan, "mm")}. ` +
        "As a rule of thumb, calcite shifts the beam by about a tenth of its length.",
      pass: Math.abs((37 * tan) / c.out("separation") - 1) < 1e-6 && c.out("separation") >= 4,
    };
  },
});
