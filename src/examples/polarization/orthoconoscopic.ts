import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/orthoconoscopic",
  title: "Is this rock section 30 µm thick?",
  scenario:
    "Rock samples are ground down to 30 µm for the polarizing microscope. To check the thickness, a geologist looks at a quartz grain with its optic axis in the plane of the section. " +
    "Which path difference should it show between crossed polarizers?",
  inputs: { crystal: "quartz", axis: 90, thickness: 30 },
  results: ["effectiveBirefringence", "retardance", "order"],
  steps(c) {
    return [
      `Quartz splits light only weakly. The two indices differ by ${c.output("effectiveBirefringence")}.`,
      `Over 30 µm one wave falls behind by ${c.output("retardance")}. That is ${c.value(c.out("order"), "")} wavelengths of green light.`,
      "This is still in the first order of the interference colours, where quartz looks grey to pale yellow. If the grain is clearly yellow or red, the section is too thick and has to be ground further.",
      "Only grains with the axis in the plane show the full value. Tilted grains look darker, so the brightest quartz grains are the ones to judge by.",
    ];
  },
  check(c) {
    const R = 0.009 * 30e3;
    return {
      text: `Mineral tables list the birefringence of quartz as 0.009. Times 30 µm that is ${c.value(R, "nm")}, close to the ${c.output("retardance")} found here.`,
      pass: Math.abs(R / c.out("retardance") - 1) < 0.03,
    };
  },
});
