import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/thermal-vs-photochemical",
  title: "Blue laser line seen for a quarter of an hour",
  scenario:
    "In a setup with a 450 nm laser, a weak reflection falls on the place where someone aligns optics for 1000 s. " +
    "The source looks like a point. Which limit counts, the one against heating or the one against photochemical damage?",
  inputs: { wavelength: 450, exposureTime: 1000, alpha: 1.5 },
  results: ["thermalPower", "photochemicalPower", "crossover", "photochemicalLimit"],
  steps(c) {
    return [
      "Blue light can harm the retina in two ways: by heat, and by slow photochemistry that adds up over the exposure.",
      `The thermal limit allows ${c.value(1000 * c.out("thermalPower"), "mW")} through the pupil, the photochemical one only ${c.value(1e6 * c.out("photochemicalPower"), "µW")}.`,
      `The lower one counts. At 450 nm the photochemical limit takes over from ${c.output("crossover")} of exposure.`,
      "Eyewear chosen for a short glance is therefore too weak for alignment work. The numbers hold for a point source at 450 nm. They cover neither the skin nor pulses, nor people with greater sensitivity to light, and other light that reaches the eye that day adds to the photochemical dose.",
    ];
  },
  check(c) {
    const area = Math.PI * 3.5e-3 ** 2;
    return {
      text:
        `IEC 60825-1 limits a Class 1 laser at 450 nm to 39 µW for long exposures. The photochemical limit of 1 W/m² through a 7 mm pupil is ${c.value(1e6 * area, "µW")}, the same figure. ` +
        `The dose over 1000 s is then ${c.value(1 * 1000, "J/m²", 4)}.`,
      pass: Math.abs((1e6 * area) / 39 - 1) < 0.02 && Math.abs(area / c.out("photochemicalPower") - 1) < 1e-3 && Math.abs(c.out("photochemicalLimit") - 1000) < 1e-6 && c.out("photochemicalGoverns") === 1,
    };
  },
});
