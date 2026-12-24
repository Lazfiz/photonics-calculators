import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/optical-sectioning-thickness",
  title: "Section thickness of a confocal microscope",
  scenario:
    "A confocal microscope with a 1.4 NA oil lens records green fluorescence at 520 nm. The pinhole is set to 1 Airy unit. " +
    "How thick is the optical section, and what step size should the stack have?",
  inputs: { wavelength: 520, na: 1.4, refractiveIndex: 1.518, pinholeAU: 1 },
  results: ["confocal", "waveOptical", "pointPinhole", "pinholeDiameter"],
  steps(c) {
    return [
      `One Airy unit corresponds to ${c.output("pinholeDiameter")} in the sample.`,
      `The common formula from the microscope handbook gives a section of ${c.output("confocal")}. The full wave calculation gives ${c.output("waveOptical")}.`,
      `The handbook formula adds a geometric term and is on the safe side. A closed pinhole would reach ${c.output("pointPinhole")}, but hardly any light would pass.`,
      `For the stack, half of the wave value is a sensible step, about ${c.value(c.out("waveOptical") / 2, "µm", 2)}. In a watery sample the refractive index differs from oil, and the section gets thicker with depth.`,
    ];
  },
  check(c) {
    const angle = Math.asin(1.4 / 1.518);
    const drop = 2 * 1.518 * Math.sin(angle / 2) ** 2;
    const point = (0.64 * 0.52) / drop;
    const wave = (0.88589 * 0.52) / drop;
    const geometry = (Math.SQRT2 * 1.518 * ((1.22 * 0.52) / 1.4)) / 1.4;
    const total = Math.hypot(wave, geometry);
    return {
      text:
        `The lens collects up to ${c.value((angle * 180) / Math.PI, "°")}. From that angle, 0.64λ/(2n sin²(α/2)) is ${c.value(point, "µm")} for a closed pinhole. ` +
        `The handbook value joins a wave part of ${c.value(wave, "µm")} and a pinhole part of ${c.value(geometry, "µm")} as the sides of a right triangle: ${c.value(total, "µm")}.`,
      pass: Math.abs(point / c.out("pointPinhole") - 1) < 1e-3 && Math.abs(total / c.out("confocal") - 1) < 0.005 && c.out("waveOptical") > point && c.out("waveOptical") < total,
    };
  },
});
