import { defineExample } from "../types";

export default defineExample({
  href: "/materials/two-photon-absorption",
  title: "Femtosecond pulses at 388 nm in thin lithium niobate",
  scenario:
    "Femtosecond pulses at 388 nm reach 276 GW/cm² inside a lithium niobate plate 70 µm thick. One photon does not carry enough energy to be absorbed, but two do. " +
    "Beyer et al. (Phys. Rev. E 71, 056603, 2005) measured β = 3.5 cm/GW. How much light gets through?",
  inputs: { material: "custom", wavelength: 388, lambdaRef: 388, beta: 3.5, bandGap: 4, intensity: 276, thickness: 0.07 },
  results: ["alpha2", "transmission", "loss"],
  steps(c) {
    return [
      `At the peak intensity the two-photon absorption acts like a coefficient of βI₀ = ${c.output("alpha2")}.`,
      `It weakens as the light is absorbed, so the loss is not exponential: T = 1/(1 + βI₀L) = ${c.output("transmission")}.`,
      `That is a loss of ${c.output("loss")} at the peak of the pulse. Its weaker edges and flanks lose less, so a power meter reads a higher transmission.`,
      `A plate twice as thick still passes ${c.value(100 / (1 + 2 * 6.762), "%", 2)}, about half as much. An ordinary absorber would square the transmission instead. Surface reflections come on top.`,
    ];
  },
  check(c) {
    const product = 3.5 * 276 * 0.007;
    const exponential = 100 * Math.exp(-product);
    return {
      text:
        `βI₀L = 3.5 × 276 × 0.007 = ${c.value(product, "")}; the paper prints 7 for this plate. An ordinary absorber with the same starting coefficient would pass only ` +
        `${c.value(exponential, "%", 2)}.`,
      pass: Math.abs(product - 7) < 0.5 && Math.abs(100 / (1 + product) / c.out("transmission") - 1) < 1e-6 && exponential < c.out("transmission"),
    };
  },
});
