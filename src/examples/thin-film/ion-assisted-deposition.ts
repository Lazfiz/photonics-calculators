import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/ion-assisted-deposition",
  title: "Enough ions for a dense TiO₂ film?",
  scenario:
    "Titanium dioxide is evaporated at 0.3 nm/s while an ion source shoots argon ions of 150 eV at the growing film. A probe at the substrate measures 100 µA/cm². " +
    "How many ions arrive for each molecule, and how much energy do they bring?",
  inputs: { material: "TiO2", ionEnergy: 150, ionCurrentDensity: 100, depositionRate: 0.3 },
  results: ["ionFlux", "moleculeFlux", "ratio", "energyPerMolecule"],
  steps(c) {
    return [
      `The current is a flux of ${c.output("ionFlux")} for the ions. For the molecules, the growth rate gives ${c.output("moleculeFlux")}.`,
      `So there are ${c.output("ratio")} ions for each molecule, about two for every three.`,
      `Each molecule receives ${c.output("energyPerMolecule")} on average. That is far more than the few eV that hold it in place, so loose molecules are pushed into gaps and the film gets denser.`,
      "How dense it becomes can't be calculated from this. Too much energy damages the film and makes it absorb. These numbers help to repeat a good recipe at another rate: keep the energy per molecule the same.",
    ];
  },
  check(c) {
    const ions = 1 / q;
    return {
      text:
        `100 µA/cm² is 1 A/m². Divided by the elementary charge that is ${c.value(ions, "ions/(m²·s)")}. ` +
        `At 0.3 nm/s each molecule takes up ${c.value((0.3 / c.out("moleculeFlux")) * 1e18, "nm³")}, a cube with an edge of ${c.value(Math.cbrt((0.3 / c.out("moleculeFlux")) * 1e18), "nm")}, the right size for TiO₂.`,
      pass: Math.abs(ions / c.out("ionFlux") - 1) < 1e-6 && Math.abs(Math.cbrt((0.3 / c.out("moleculeFlux")) * 1e18) - 0.3) < 0.05,
    };
  },
});
