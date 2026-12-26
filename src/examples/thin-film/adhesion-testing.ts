import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/adhesion-testing",
  title: "Bending coated thin glass around a drum",
  scenario:
    "Glass 0.1 mm thin with a 100 nm hard coating is led over a drum with a radius of 50 mm. The coating is on the outside and is stretched. " +
    "How strongly is it loaded?",
  inputs: { method: "bend", substrateThickness: 0.1, bendRadius: 50, filmThickness: 100 },
  results: ["bendStrain", "bendStress", "channelG", "delaminationG"],
  steps(c) {
    return [
      `On the outside the glass surface is stretched by h/(2R) = ${c.output("bendStrain")}, and the coating with it.`,
      `With 70 GPa stiffness this makes a tensile stress of ${c.output("bendStress")}. A coating that already has tensile stress from deposition gets this on top.`,
      `A crack through the coating would release ${c.output("channelG")}, peeling off ${c.output("delaminationG")}. Oxide coatings need several J/m² to crack, so there is a large reserve.`,
      "Half the radius doubles the stress and quadruples the energy. The glass itself is more likely to break first, because small damage at its edges grows under tension. That is not part of this calculation.",
    ];
  },
  check(c) {
    const strain = 0.1 / (2 * 50);
    const stress = (70e9 * strain) / (1 - 0.2 ** 2);
    const G = (stress ** 2 * 100e-9 * (1 - 0.2 ** 2)) / (2 * 70e9);
    return {
      text:
        `0.1 mm/(2 × 50 mm) = ${c.value(100 * strain, "%")}. The film cannot shrink sideways, so the stress is Eε/(1 − ν²) = ${c.value(stress / 1e6, "MPa")}. ` +
        `The elastic energy stored in it is σ²h(1 − ν²)/(2E) = ${c.value(G, "J/m²")}, which is what peeling releases.`,
      pass: Math.abs(stress / 1e6 / c.out("bendStress") - 1) < 1e-3 && Math.abs(G / c.out("delaminationG") - 1) < 1e-3,
    };
  },
});
