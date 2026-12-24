import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/temporal-noise",
  title: "Where the noise of a small pixel comes from",
  scenario:
    "An image sensor is read with 1 MHz bandwidth and has 2 e⁻ of white read noise. Below 200 kHz the 1/f noise of its tiny transistor is the stronger part. " +
    "Is it worth fighting the 1/f noise?",
  inputs: { readNoise: 2, kneeFreq: 200000, fLow: 50, bandwidth: 1000000, exposureTime: 1, darkCurrent: 0.1 },
  results: ["flickerNoise", "darkShotNoise", "totalNoise", "totalNoiseVoltage"],
  steps(c) {
    return [
      `Between 50 Hz and 1 MHz the 1/f noise adds up to ${c.output("flickerNoise")}. That is more than the 2 e⁻ of white noise.`,
      `The dark charge of a 1 s exposure adds ${c.output("darkShotNoise")}. It hardly counts.`,
      `All parts add in squares to ${c.output("totalNoise")}, or ${c.output("totalNoiseVoltage")} at the pixel.`,
      "Without 1/f noise the total would be close to 2 e⁻, so the effort pays off. Reading each pixel twice in quick succession and subtracting removes the slow part. The exact gain depends on the timing, which this page does not model.",
    ];
  },
  check(c) {
    // White density e² = 2²/B up to B; the 1/f part is e²·fc/f. Midpoint rule on a logarithmic grid.
    let sum = 0;
    const n = 4000, step = Math.log(1e6 / 50) / n;
    for (let i = 0; i < n; i++) { const f = 50 * Math.exp((i + 0.5) * step); sum += ((4 / 1e6) * 2e5) / f * f * step; }
    const flicker = Math.sqrt(sum);
    return {
      text:
        `Adding the 1/f spectrum in 4000 narrow bands gives ${c.value(flicker, "e⁻")}. ` +
        `√(2² + ${c.value(flicker, "")}² + 0.1) = ${c.value(Math.sqrt(4 + sum + 0.1), "e⁻")}.`,
      pass: Math.abs(flicker / c.out("flickerNoise") - 1) < 1e-3 && Math.abs(Math.sqrt(4 + sum + 0.1) / c.out("totalNoise") - 1) < 1e-3,
    };
  },
});
