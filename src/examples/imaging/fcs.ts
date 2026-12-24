import { k_B, N_A } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/fcs",
  title: "Calibrating the focus of an FCS microscope",
  scenario:
    "Fluorescence correlation counts single molecules drifting through a laser focus. A 10 nM solution of a small dye gives a diffusion time of 36 µs in a focus of 0.25 µm radius and 1.25 µm half-length. " +
    "Do the diffusion coefficient and the concentration make sense?",
  inputs: { w0: 0.25, z0: 1.25, tauD: 0.036, concentration: 10 },
  results: ["volume", "meanNumber", "g0", "diffusionCoefficient", "countRate"],
  steps(c) {
    return [
      `The focus holds ${c.output("volume")}. At 10 nM that is ${c.value(c.out("meanNumber"), "molecules")} on average.`,
      `So few molecules make the light flicker. The correlation starts at 1/N = ${c.output("g0")}, before the triplet part is added.`,
      `The diffusion time gives w₀²/(4τ_D) = ${c.output("diffusionCoefficient")}, typical of a small dye in water.`,
      "In practice it runs the other way: a dye with a known coefficient calibrates the focus, and the size of the focus then gives the coefficient of the sample. An error of 5 % in the radius becomes 10 % in the result.",
    ];
  },
  check(c) {
    const volume = Math.PI ** 1.5 * 0.25 ** 2 * 1.25;
    const number = 1e-8 * N_A * volume * 1e-15;
    const radius = (k_B * 293.15) / (6 * Math.PI * 1.0e-3 * c.out("diffusionCoefficient") * 1e-12);
    return {
      text:
        `π^(3/2) w₀² z₀ is ${c.value(volume, "µm³")}, the same as in femtolitres, and holds ${c.value(number, "molecules")} at 10 nM. The Stokes–Einstein relation turns the coefficient into a radius of ${c.value(radius * 1e9, "nm", 2)} in water at 20 °C, ` +
        "the size of a dye molecule.",
      pass: Math.abs(volume / c.out("volume") - 1) < 1e-3 && Math.abs(number / c.out("meanNumber") - 1) < 1e-3 && radius > 0.3e-9 && radius < 0.8e-9,
    };
  },
});
