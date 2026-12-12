import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/amplifier-noise",
  title: "Read noise and the smallest detectable signal",
  scenario:
    "A CCD output amplifier has 3 e⁻ rms of input-referred noise, and the ADC is set to 1 e⁻ per count. A pixel " +
    "collects 100 electrons. How noisy is that, and what is the faintest signal the camera can detect?",
  inputs: { en: 3, gain: 1, signal: 100 },
  results: ["noiseDn", "totalNoise", "snrTotal", "minDetectable"],
  steps(c) {
    return [
      "The ADC adds quantisation noise of g/√12 = 0.29 e⁻. Added in quadrature to the 3 e⁻ amplifier noise, it " +
        `gives a read floor of ${c.output("noiseDn")}, the same in electrons at 1 e⁻ per count.`,
      `The 100 electrons bring ${c.output("shotNoise")} of shot noise. The total is ${c.output("totalNoise")}, ` +
        `so the SNR is ${c.output("snrTotal")}.`,
      `The faintest signal with SNR = 3 is ${c.output("minDetectable")}. Below about 9 e⁻, where √S equals the ` +
        "3 e⁻ read floor, the amplifier noise matters more than the photon statistics.",
    ];
  },
  check(c) {
    const en = c.inputs.en as number;
    const g = c.inputs.gain as number;
    const S = c.inputs.signal as number;
    const read2 = en * en + (g * g) / 12;
    const total = Math.sqrt(S + read2);
    const smin = (9 + Math.sqrt(81 + 36 * read2)) / 2;
    return {
      text:
        `√(100 + 3² + 1²/12) = ${c.value(total, "e⁻", 5)}; solving S/√(S + σ²) = 3 gives S = (9 + √(81 + 36σ²))/2 = ` +
        `${c.value(smin, "e⁻", 4)}.`,
      pass: Math.abs(total / c.out("totalNoise") - 1) < 1e-9 && Math.abs(smin / c.out("minDetectable") - 1) < 1e-9,
    };
  },
});
