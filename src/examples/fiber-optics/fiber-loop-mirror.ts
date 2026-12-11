import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-loop-mirror",
  title: "A Sagnac loop mirror with a 40:60 coupler as a fibre laser output coupler",
  scenario:
    "A fibre laser at 1550 nm ends in a Sagnac loop mirror built from a 40:60 coupler, so part of the light leaves the " +
    "cavity. Splices and the coupler's excess loss add 0.5 dB. A second version puts 2 m of PM fibre (B = 4 × 10⁻⁴) in " +
    "the loop to make a comb filter for multiwavelength lasing.",
  inputs: { couplingRatio: 40, loss: 0.5, wavelength: 1550, fiberLength: 2, birefringence: 0.0004 },
  results: ["reflectance", "transmittance", "combPeriod", "combExtinction"],
  steps(c) {
    return [
      "The two counter-propagating waves return to the coupler in phase. With power coupling k and loop transmission " +
        `τ, the mirror reflects 4k(1 − k)τ = ${c.output("reflectance")}.`,
      `It transmits (1 − 2k)²τ = ${c.output("transmittance")}, the laser's output. The rest of the light is the 0.5 dB loss.`,
      `With the PM section, the two directions see different birefringent phases, and the transmission becomes a comb ` +
        `with period λ²/(B L) = ${c.output("combPeriod")}.`,
      `A 40:60 coupler doesn't null the comb completely: its extinction is ${c.output("combExtinction")}.`,
    ];
  },
  check(c) {
    const k = (c.inputs.couplingRatio as number) / 100;
    const tau = 10 ** (-(c.inputs.loss as number) / 10);
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const period = (lambda * lambda) / ((c.inputs.birefringence as number) * (c.inputs.fiberLength as number)) * 1e9;
    return {
      text:
        `With τ = 10^(−0.05) = ${c.value(tau, "", 3)}: 4 × 0.4 × 0.6 × τ = ${c.value(100 * 4 * k * (1 - k) * tau, "%")} and ` +
        `0.2² × τ = ${c.value(100 * (1 - 2 * k) ** 2 * tau, "%")}; (1.55 µm)²/(4 × 10⁻⁴ × 2 m) = ${c.value(period, "nm")}.`,
      pass: Math.abs((100 * 4 * k * (1 - k) * tau) / c.out("reflectance") - 1) < 1e-9 &&
        Math.abs((100 * (1 - 2 * k) ** 2 * tau) / c.out("transmittance") - 1) < 1e-9 && Math.abs(period / c.out("combPeriod") - 1) < 1e-9,
    };
  },
});
