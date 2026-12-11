import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/confocal-pin-hole",
  title: "Pinhole size for a 63×/1.4 oil objective at 488 nm",
  scenario:
    "A home-built confocal microscope uses a 63×, 1.4 NA oil objective (n = 1.518) with 488 nm excitation. The total " +
    "magnification from the sample to the pinhole is 63×. Which pinhole gives 1 Airy unit, and what does it give?",
  inputs: { wavelength: 488, na: 1.4, magnification: 63, nImmersion: 1.518, pinholeAU: 1 },
  results: ["airyObject", "pinholeDiameter", "lateral", "section"],
  steps(c) {
    return [
      `One Airy unit at the sample is 1.22 λ/NA = ${c.output("airyObject")}.`,
      `Magnified 63×, that is ${c.output("pinholeDiameter")} at the pinhole: the standard 25 µm or 30 µm pinholes are ` +
        "close.",
      `At 1 AU the pinhole passes ${c.output("throughput")} of an in-focus point's light, with a lateral FWHM of ` +
        `${c.output("lateral")} and an optical section of ${c.output("section")}.`,
    ];
  },
  check(c) {
    const au = ((1.22 * (c.inputs.wavelength as number)) / (c.inputs.na as number)) * (c.inputs.magnification as number) / 1000;
    return {
      text: `1.22 × 488 nm / 1.4 × 63 = ${c.value(au, "µm")}, the pinhole above.`,
      pass: Math.abs(au / c.out("pinholeDiameter") - 1) < 1e-9,
    };
  },
});
