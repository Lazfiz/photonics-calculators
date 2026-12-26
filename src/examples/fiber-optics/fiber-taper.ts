import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-taper",
  title: "Pulling a fibre thin without losing light",
  scenario:
    "A standard fibre is heated over a length of 5 mm and pulled out by 15 mm, as a first step towards a fused coupler. " +
    "How thin does it get, and does the light stay in its mode on the way down?",
  inputs: { heaterWidth: 5, elongation: 15 },
  results: ["waistDiameter", "transitionLength", "transitionDiameter", "worstAdiabaticity"],
  steps(c) {
    return [
      `The glass keeps its volume, so the middle gets thinner: ${c.output("waistDiameter")} instead of 125 µm. The slope on each side is ${c.output("transitionLength")} long.`,
      `Where the fibre is thinner than ${c.output("transitionDiameter")}, the core is too small to hold the light. From there on the whole glass fibre guides it, with air as the cladding.`,
      `Such a thick guide could carry many modes. If the slope is gentle, the light stays in the first one. Here the steepest point reaches ${c.value(100 * c.out("worstAdiabaticity"), "%", 2)} of the allowed angle, so little is lost.`,
      "The rule for the angle is a rough guide, so the loss should be measured while pulling. From here on dust and moisture on the surface cost light, and the waist has to stay clean.",
    ];
  },
  check(c) {
    const d = 125 * Math.exp(-15 / (2 * 5));
    const volume = Math.exp(-15 / 5);
    return {
      text:
        `With a hot zone of fixed length the diameter falls as e^(−x/(2L₀)): 125 µm × e^(−1.5) = ${c.value(d, "µm")}. The cross-section is then ${c.value(100 * volume, "%")} of the original, e^(−3).`,
      pass: Math.abs(d / c.out("waistDiameter") - 1) < 1e-6,
    };
  },
});
