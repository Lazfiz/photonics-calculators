import { k_B_eV } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/geiger-mode-avalanche",
  title: "Cooling a photon counter to −20 °C at fixed voltage",
  scenario:
    "A silicon photon counter runs 3 V above breakdown at 25 °C and gives 139 dark counts per second. It is cooled to −20 °C, but the supply voltage stays as it is. " +
    "What changes besides the dark counts?",
  inputs: { temperature: -20 },
  results: ["excessBias", "pde", "darkCountRate", "afterpulseProbability"],
  steps(c) {
    return [
      `The breakdown voltage falls by 54 mV per degree, ${c.value(-c.out("bvShift"), "V")} in all. The excess voltage grows to ${c.output("excessBias")}.`,
      `The dark counts drop from 139 to ${c.output("darkCountRate", 2)}.`,
      `The higher excess voltage also raises the detection efficiency, from 40 % to ${c.output("pde")}.`,
      `The drawback is afterpulsing: ${c.output("afterpulseProbability")} instead of 0.41 %. In the cold, traps also empty more slowly than assumed here. ` +
        "For constant results the supply should follow the breakdown voltage.",
    ];
  },
  check(c) {
    const arrhenius = Math.exp((0.85 / k_B_eV) * (1 / 298.15 - 1 / 253.15));
    const field = Math.exp(0.159 * (c.out("excessBias") - 3)) * (c.out("pde") / 40);
    return {
      text:
        `With an activation energy of 0.85 eV, 45 degrees of cooling alone divide the dark counts by ${c.value(1 / arrhenius, "")}. The stronger field and the better detection give back a factor of ${c.value(field, "")}. ` +
        `139 divided by ${c.value(1 / arrhenius, "")} and multiplied by ${c.value(field, "")} is ${c.value(139 * arrhenius * field, "", 2)} per second.`,
      pass: Math.abs((139 * arrhenius * field) / c.out("darkCountRate") - 1) < 0.01,
    };
  },
});
