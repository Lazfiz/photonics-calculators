import { k_B, N_A } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/heat-capacity",
  title: "Heating a 300 mm silicon wafer to 400 °C",
  scenario:
    "A silicon wafer of 300 mm weighs 128 g. A process heats it from 20 to 400 °C with 2 kW reaching the wafer. " +
    "How much heat does it take, and how long?",
  inputs: { material: "si", mass: 128, temp: 300, t1: 293, t2: 673 },
  results: ["cp", "meanCp", "heat"],
  steps(c) {
    return [
      `At room temperature silicon takes ${c.output("cp")}. It takes more as it gets hotter, ${c.output("meanCp")} on average up to 400 °C.`,
      `The wafer needs ${c.value(c.out("heat") / 1000, "kJ")} for the 380 K.`,
      `With 2 kW that is ${c.value(c.out("heat") / 2000, "s")}.`,
      `The value at room temperature would give ${c.value((c.out("cp") * 128 * 380) / 1000, "kJ")}, ${c.value(100 * (1 - (c.out("cp") * 128 * 380) / c.out("heat")), "%", 2)} too little. ` +
        "Heat lost by radiation and gas comes on top; near 400 °C it can no longer be ignored.",
    ];
  },
  check(c) {
    const mass = Math.PI * 15 ** 2 * 0.0775 * 2.329;
    const limit = (3 * N_A * k_B) / 28.0855;
    return {
      text:
        `A disk of 300 mm and 775 µm weighs ${c.value(mass, "g")} at 2.329 g/cm³. The rule of Dulong and Petit, 3R per mole, sets ${c.value(limit, "J/(g·K)")} for hot silicon; the mean is ${c.value((100 * c.out("meanCp")) / limit, "%", 2)} of it.`,
      pass: Math.abs(mass / 128 - 1) < 0.01 && c.out("meanCp") < limit && c.out("cp") < c.out("meanCp"),
    };
  },
});
