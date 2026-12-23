import { N_A, TORR, k_B } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/thermal-evaporation",
  title: "Evaporating an aluminium mirror",
  scenario:
    "A glass disc of 150 mm diameter is to get 100 nm of aluminium. The melt, 30 mm across, sits 40 cm below at 1200 °C, in a vacuum of 10⁻⁶ Torr. " +
    "How long does it take, and is the film even?",
  inputs: { material: "Al", sourceTemp: 1200, sourceSubstrateDist: 40, sourceDiameter: 3, substrateRadius: 7.5, chamberPressure: 0.000001, substrateTemp: 20 },
  results: ["rate", "edgeThickness", "vapourPressure", "meanFreePath"],
  steps(c) {
    const metal = (c.out("rate") * 1e-9 * 2700 * N_A) / 26.982e-3;
    const gas = (1e-6 * TORR) / Math.sqrt(2 * Math.PI * ((28.014e-3 / N_A) * k_B * 293.15));
    return [
      `At 1200 °C aluminium has a vapour pressure of ${c.output("vapourPressure")}. The film grows by ${c.output("rate")} at the centre, so 100 nm take ${c.value(100 / c.out("rate") / 60, "min", 2)}.`,
      `The edge is farther away and sees the melt at an angle: it gets ${c.output("edgeThickness")} of the thickness. Rotating the disc off axis evens that out.`,
      `An atom flies ${c.output("meanFreePath", 2)} before it meets a gas molecule, so the vapour travels in straight lines.`,
      `The vacuum still matters. Residual gas hits the film at ${c.value(gas, "m⁻²s⁻¹", 2)}, one molecule for every ${c.value(metal / gas, "", 2)} aluminium atoms. Aluminium binds oxygen and water, so a ` +
        "bright mirror needs a faster rate or a better vacuum.",
    ];
  },
  check(c) {
    // Flux from gas kinetics, n·v̄/4, then a cosine source: mass rate/(π h²) on axis.
    const T = 1473.15, m = 26.982e-3 / N_A;
    const flux = ((c.out("vapourPressure") / (k_B * T)) * m * Math.sqrt((8 * k_B * T) / (Math.PI * m))) / 4;
    const grams = flux * Math.PI * 0.015 ** 2 * 1e3;
    const rate = (grams / 1e3 / (Math.PI * 0.4 ** 2) / 2700) * 1e9;
    return {
      text:
        `From gas kinetics, a vapour of this pressure loses a quarter of density times mean speed through a surface: ${c.value(grams * 1e3, "mg/s")} from the whole melt. ` +
        `Spread by the cosine law over 40 cm that is ${c.value(rate, "nm/s")}.`,
      pass: Math.abs(rate / c.out("rate") - 1) < 1e-4 && Math.abs(100 / (1 + (7.5 / 40) ** 2) ** 2 / c.out("edgeThickness") - 1) < 1e-6,
    };
  },
});
