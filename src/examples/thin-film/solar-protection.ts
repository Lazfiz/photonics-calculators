import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/solar-protection",
  title: "Window coating that keeps the heat out",
  scenario:
    "A window should pass daylight but reflect ultraviolet and near-infrared sunlight. One face carries a UV mirror from 300 to 400 nm, the other an infrared mirror from 720 to 1200 nm, " +
    "with ten periods per infrared stack. How much solar energy still gets in?",
  inputs: { irTo: 1200 },
  results: ["visibleTransmittance", "solarTransmittance", "solarReflected", "uvTransmittance", "nirTransmittance"],
  steps(c) {
    return [
      `${c.output("visibleTransmittance")} of the visible light passes, nearly as much as through plain glass (${c.output("bareGlassTransmittance")}).`,
      `Of the ultraviolet only ${c.output("uvTransmittance")} remains, and of the near-infrared ${c.output("nirTransmittance")}.`,
      `In total ${c.output("solarTransmittance")} of the solar energy enters and ${c.output("solarReflected")} is turned back.`,
      "Even a perfect infrared mirror would leave roughly 40 %, because that much of the solar energy is visible light. A darker window or a blind has to do the rest.",
      "The coating is taken as free of absorption and the sun as shining straight on. At a slant, the mirrors shift to shorter wavelengths.",
    ];
  },
  check(c) {
    const half = (2 / Math.PI) * Math.asin((2.35 - 1.45) / (2.35 + 1.45));
    const covered = (1 + half) / (1 - half);
    return {
      text:
        `Without absorption the shares must add up: ${c.output("solarTransmittance")} and ${c.output("solarReflected")} make ${c.value(c.out("solarTransmittance") + c.out("solarReflected"), "%", 3)}. ` +
        `One stack covers a ratio of ${c.value(covered, "")} in wavelength; 400/300 fits into one, and 1200/720 = ${c.value(1200 / 720, "")} needs two.`,
      pass: Math.abs(c.out("solarTransmittance") + c.out("solarReflected") - 100) < 1e-6 && covered > 400 / 300 && covered < 1200 / 720 && covered ** 2 > 1200 / 720 &&
        c.out("uvStacks") === 1 && c.out("irStacks") === 2,
    };
  },
});
