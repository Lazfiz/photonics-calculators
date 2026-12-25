import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/multiphoton-depth",
  title: "How deep with 30 mW?",
  scenario:
    "A two-photon microscope images green neurons in the cortex at 920 nm. The objective has NA 1.0, and the scattering length of the tissue is 200 µm. " +
    "At the surface 30 mW are enough. How much power does it take further down?",
  inputs: { na: 1, wavelength: 920, avgPower: 30, scattering: 5 },
  results: ["lateral", "axial", "attenuationLength", "depth1e2", "depth1e3"],
  steps(c) {
    const l = c.out("attenuationLength");
    return [
      `The focus is ${c.output("lateral")} wide and ${c.output("axial")} long, small enough for dendrites.`,
      `Unscattered light falls by a factor e every ${c.output("attenuationLength")}. The signal follows the square of the power and falls twice as fast. At constant power only 1 % is left at ${c.output("depth1e2")}.`,
      `To keep the signal, the power has to grow with e^(z/ℓ). At 300 µm that is ${c.value(30 * Math.exp(300 / l), "mW")}, and at ${c.output("depth1e2")} already ${c.value(30 * Math.exp(c.out("depth1e2") / l), "mW")}.`,
      "Heating of the tissue ends this race long before the laser does. The scattering length varies with age and region, so the depth is an estimate.",
    ];
  },
  check(c) {
    const width = 2 * Math.sqrt(Math.log(2)) * (0.325 * 920) / Math.SQRT2;
    const steps = Math.log(100) / 2;
    return {
      text:
        `For NA above 0.7 Zipfel's formula gives a 1/e radius of 0.325 λ/(√2 NA^0.91), so the width is ${c.value(width, "nm")}. ` +
        `A signal of 1 % means e^(−2z/ℓ) = 0.01, so z is ${c.value(steps, "attenuation lengths")}, ${c.value(steps * c.out("attenuationLength"), "µm")}.`,
      pass: Math.abs(width / c.out("lateral") - 1) < 0.002 && Math.abs((steps * c.out("attenuationLength")) / c.out("depth1e2") - 1) < 1e-6,
    };
  },
});
