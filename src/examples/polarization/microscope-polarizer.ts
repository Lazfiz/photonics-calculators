import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/microscope-polarizer",
  title: "How dark a polarizing microscope gets at NA 0.6",
  scenario:
    "A polarizing microscope should show faint stress in glass. Its polarizers reach an extinction ratio of 10⁵. The condenser is opened to NA 0.6 with a 0.65 NA objective, " +
    "and two uncoated flat glass surfaces lie in the cone of light. What limits the dark field, at 546 nm?",
  inputs: { logER: 5, condenserNA: 0.6 },
  results: ["systemERdB", "surfacesER", "minRetardance"],
  steps(c) {
    return [
      `Two such polarizers alone would reach an extinction of ${c.value(c.out("sheetsER"), "")} for unpolarized light.`,
      `The steep rays meet the glass surfaces at an angle, where the two polarizations pass unequally and the light turns slightly. That alone limits the extinction to ${c.value(c.out("surfacesER"), "")}.`,
      `Together they give ${c.value(c.out("systemER"), "")}, or ${c.output("systemERdB")}. A sample needs ${c.output("minRetardance")} of retardance to match the leftover light.`,
      "Better polarizers would hardly help here. Closing the condenser does, at the cost of resolution.",
    ];
  },
  check(c) {
    const both = 1 / (1 / c.out("sheetsER") + 1 / c.out("surfacesER"));
    const visible = (546 / Math.PI) * Math.asin(1 / Math.sqrt(c.out("systemER")));
    return {
      text:
        `Leaks add: 1/${c.value(c.out("sheetsER"), "")} + 1/${c.value(c.out("surfacesER"), "")} is one part in ${c.value(both, "")}. A retardance R at 45° passes sin²(πR/λ), ` +
        `which equals that leak at ${c.value(visible, "nm")}.`,
      pass: Math.abs(both / c.out("systemER") - 1) < 0.001 && Math.abs(visible / c.out("minRetardance") - 1) < 0.01,
    };
  },
});
