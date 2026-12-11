import { defineExample } from "../types";

export default defineExample({
  href: "/materials/birefringent-crystals",
  title: "Why a quartz half-wave plate for 1064 nm is multi-order",
  scenario:
    "An optics shop is asked for a crystal-quartz half-wave plate at 1064 nm. A zero-order plate would be very thin, so " +
    "they consider a 0.5 mm plate instead and check its retardance.",
  inputs: { crystal: "quartz", wavelength: 1064, thickness: 0.5 },
  results: ["dn", "halfWaveThickness", "retardance"],
  steps(c) {
    return [
      `At ${c.input("wavelength")} quartz has nₒ = ${c.output("no")} and nₑ = ${c.output("ne")}: Δn = ${c.output("dn")}.`,
      `A zero-order half-wave plate needs a thickness of λ/(2Δn) = ${c.output("halfWaveThickness")}, too thin to polish ` +
        "and mount on its own.",
      `The ${c.input("thickness")} plate gives Δn t/λ = ${c.output("retardance")}. Only the fraction counts, so it is not ` +
        "a half-wave plate as it is: the thickness has to be set so that the retardance ends in .5.",
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const dn = c.out("dn");
    const half = (lambda / (2 * dn)) * 1e6;
    const ret = (dn * (c.inputs.thickness as number) * 1e-3) / lambda;
    const order = Math.floor(ret);
    const target = ((order + 0.5) * lambda) / dn * 1e3;
    return {
      text:
        `λ/(2Δn) = ${c.value(half, "µm")} and Δn t/λ = ${c.value(ret, "waves", 4)}. For ${order}.5 waves the plate would be ` +
        `${c.value(target, "mm", 4)} thick.`,
      pass: Math.abs(half / c.out("halfWaveThickness") - 1) < 1e-9 && Math.abs(ret / c.out("retardance") - 1) < 1e-9,
    };
  },
});
