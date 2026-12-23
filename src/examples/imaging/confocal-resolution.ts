import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/confocal-resolution",
  title: "Pinhole for a 63×, 1.4 NA oil objective",
  scenario:
    "A confocal microscope images green fluorescence at 520 nm with a 63×, 1.4 NA oil objective. The pinhole is set to one Airy " +
    "unit. What does it bring compared with a widefield image?",
  inputs: { wavelength: 520, na: 1.4, pinholeAU: 1, refractiveIndex: 1.518, magnification: 63 },
  results: ["pinholeDiameter", "confocalLateral", "widefieldLateral", "confocalAxial", "section"],
  steps(c) {
    return [
      `One Airy unit is the first dark ring of the image of a point. Behind the objective it is ${c.output("pinholeDiameter")} across.`,
      `Sideways the pinhole hardly helps: ${c.output("confocalLateral")} against ${c.output("widefieldLateral")} in widefield.`,
      `In depth a point is ${c.output("confocalAxial")} long instead of ${c.output("widefieldAxial")}.`,
      `The real gain is sectioning. A thin fluorescent layer fades to half within a depth of ${c.output("section")} in total; in widefield it never ` +
        "fades, it only blurs.",
      "Any further magnification between the objective and the pinhole makes the pinhole larger by the same factor.",
    ];
  },
  check(c) {
    const airy = (1.22 * 520) / 1.4;
    const ratio = c.out("confocalLateral") / c.out("widefieldLateral");
    return {
      text:
        `1.22 λ/NA is ${c.value(airy, "nm")} in the sample and ${c.value((airy * 63) / 1000, "µm")} behind 63×. A closed pinhole could sharpen the image by ` +
        `about √2 at most; at one Airy unit the width is ${c.value(ratio, "")} of widefield, between that and no gain.`,
      pass: Math.abs((airy * 63) / 1000 / c.out("pinholeDiameter") - 1) < 1e-3 && ratio > 0.7 && ratio < 1,
    };
  },
});
