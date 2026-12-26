import { defineExample } from "../types";

export default defineExample({
  href: "/materials/thermal-expansion",
  title: "An aluminium plate in a warm room",
  scenario:
    "Two mirrors of an interferometer stand 300 mm apart on an aluminium plate (23.1 × 10⁻⁶/K). During the day the lab warms by 15 °C. " +
    "How far do the mirrors move apart?",
  inputs: { alpha: 23.1, dT: 15, length: 300 },
  results: ["dL", "strain", "waves"],
  steps(c) {
    return [
      `The plate grows by αLΔT = ${c.value(c.out("dL") * 1e3, "µm")}, about the thickness of a sheet of paper.`,
      `At 633 nm that is ${c.output("waves")}. In a Michelson interferometer light travels the path twice, so ${c.value(2 * c.out("waves"), "fringes")} would pass.`,
      `To hold the path to a tenth of a wave, the temperature would have to stay within ${c.value((0.1 / c.out("waves")) * 15e3, "mK", 2)}. No normal lab does that.`,
      `Invar with about 0.9 × 10⁻⁶/K moves ${c.value(23.1 / 0.9, "times", 2)} less. A drift that is the same in both arms cancels, so equal arms help even more.`,
    ];
  },
  check(c) {
    const perKelvin = 23.1e-6 * 0.3;
    return {
      text:
        `Per degree the plate grows by ${c.value(perKelvin * 1e6, "µm")}, which is ${c.value(perKelvin / 633e-9, "waves")}. Fifteen degrees make ${c.value((15 * perKelvin) / 633e-9, "waves")}.`,
      pass: Math.abs((15 * perKelvin) / 633e-9 / c.out("waves") - 1) < 2e-3,
    };
  },
});
