import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/cooling-benefit",
  title: "Is it worth cooling a camera for faint stars?",
  scenario:
    "An astronomer takes 5 minute exposures with a silicon camera. A faint star gives 50 electrons per pixel. The camera has a dark current of 0.1 e⁻/s at 25 °C and 3 e⁻ read noise. " +
    "What does cooling to −20 °C bring?",
  inputs: { coolTemp: -20, signal: 50, exposureTime: 300, darkCurrent25Si: 0.1, readNoise: 3 },
  results: ["siReduction", "siDarkCooled", "siSnr25", "siSnrCooled"],
  steps(c) {
    return [
      `At 25 °C the dark current collects ${c.value(0.1 * 300, "electrons", 2)} in 5 minutes, more than half of the star's signal. The signal-to-noise ratio is ${c.output("siSnr25")}.`,
      `Cooling by 45 °C reduces the dark current ${c.value(c.out("siReduction"), "times", 2)}. Only ${c.value(300 * c.out("siDarkCooled"), "electrons", 2)} are left per exposure.`,
      `The ratio rises to ${c.output("siSnrCooled")}. Without cooling it would take ${c.value((c.out("siSnrCooled") / c.out("siSnr25")) ** 2, "times", 2)} as many exposures to get there.`,
      "Cooling further brings nothing more, because the star's own noise is now the largest part. The glow of the night sky is not included, and from a city it would outweigh the dark current by far.",
    ];
  },
  check(c) {
    const warm = 50 / Math.sqrt(50 + 30 + 9), best = 50 / Math.sqrt(50 + 9);
    return {
      text:
        `Signal, dark current and read noise add as squares: 50/√(50 + 30 + 9) = ${c.value(warm, "")}. With no dark current at all it would be 50/√(50 + 9) = ${c.value(best, "")}, so −20 °C is practically the best possible.`,
      pass: Math.abs(warm / c.out("siSnr25") - 1) < 1e-3 && c.out("siSnrCooled") <= best && c.out("siSnrCooled") > 0.99 * best,
    };
  },
});
