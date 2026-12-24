import { N_A, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/sputtering-deposition",
  title: "Sputtering 100 nm of copper",
  scenario:
    "A small magnetron runs a copper target at 200 W and 500 V in 3 mTorr of argon. Copper leaves an area of 2.5 cm radius, and the sample sits 8 cm away. " +
    "How long does a film of 100 nm take?",
  inputs: { target: "Cu", power: 200, voltage: 500, targetRadius: 2.5, distance: 8, substrateTemp: 25 },
  results: ["ionCurrent", "atomRate", "rate", "thermalised"],
  steps(c) {
    // On the axis a ring of radius R gives h²/(h² + R²) of what an even disc of that radius gives (cosine law).
    const ring = 8 ** 2 / (8 ** 2 + 2.5 ** 2);
    return [
      `The discharge draws 200 W/500 V = 0.4 A. Part of it is electrons leaving the target; the argon ions carry ${c.output("ionCurrent")}.`,
      `Each ion knocks out more than two copper atoms, ${c.output("atomRate")} in all.`,
      `On the axis at 8 cm the film grows by ${c.output("rate")}, so 100 nm take ${c.value(100 / c.out("rate"), "s", 2)}.`,
      `Only ${c.output("thermalised")} of the atoms lose their energy to the gas on the way, so most arrive fast and make a dense film. ` +
        `The rate takes the area as evenly worn and leaves out atoms scattered away by the gas. If all the copper left a ring at its rim, it would be ${c.value(c.out("rate") * ring, "nm/s")}. ` +
        "A test run with a thickness monitor gives the true figure.",
    ];
  },
  check(c) {
    const ions = 0.4 / 1.07;
    const perIon = (c.out("atomRate") * q) / ions;
    const density = (8960 * N_A) / 0.063546;
    const rate = c.out("atomRate") / (Math.PI * (0.08 ** 2 + 0.025 ** 2)) / density;
    return {
      text:
        `0.4 A divided by 1.07 is ${c.value(ions, "A")}, and ${c.value(perIon, "atoms per ion")} is the usual yield of copper at 500 eV. Spread by the cosine law over ` +
        `π(h² + R²) = ${c.value(Math.PI * (64 + 6.25), "cm²")}, they build ${c.value(rate * 1e9, "nm/s")} of solid copper.`,
      pass: Math.abs(ions / c.out("ionCurrent") - 1) < 1e-3 && Math.abs((rate * 1e9) / c.out("rate") - 1) < 0.01 && perIon > 2 && perIon < 2.7,
    };
  },
});
