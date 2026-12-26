import { q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/plasma-deposition",
  title: "What hits the substrate in an argon plasma?",
  scenario:
    "A coating chamber (30 cm wide, 30 cm long) runs an argon plasma at 5 mTorr. The plasma takes up 500 W. " +
    "How many ions reach the substrate, and are they fast enough to do damage?",
  inputs: { power: 500, pressure: 5, radius: 15, length: 30 },
  results: ["Te", "n0", "ionFluxAxial", "Ei"],
  steps(c) {
    return [
      `The electrons settle at a temperature of ${c.output("Te")}. The pressure and the size of the chamber decide this, not the power.`,
      `The power sets the density: ${c.output("n0")} in the centre. Twice the power gives twice as many ions.`,
      `The ion flux at the substrate is ${c.output("ionFluxAxial")}. Without a bias voltage the ions arrive with ${c.output("Ei")}, too slow to knock many atoms out of a film.`,
      "The 500 W are what the electrons absorb. The generator has to deliver more, because cables and coils get warm. Reactive gases such as oxygen or silane change the picture and are not included.",
    ];
  },
  check(c) {
    const R = 0.15, l = 0.3;
    const area = 2 * Math.PI * R * R * c.out("hl") + 2 * Math.PI * R * l * c.out("hR");
    const P = q * c.out("n0") * c.out("uB") * 1e3 * area * c.out("ET");
    return {
      text:
        `Every ion that reaches a wall costs ${c.output("ET")}. The ions leave at ${c.output("uB")}, and the walls count like ${c.value(area * 1e4, "cm²")} at the density of the centre. Multiplied together, that is ${c.value(P, "W")}, the power put in.`,
      pass: Math.abs(P / 500 - 1) < 1e-3,
    };
  },
});
