import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/photon-transfer",
  title: "Photon transfer curve of an sCMOS camera from its datasheet",
  scenario:
    "An sCMOS camera's datasheet lists a conversion gain of 0.46 e⁻/DN, 1.6 e⁻ rms read noise, a 30 000 e⁻ full well " +
    "and 1 % PRNU. The photon transfer curve shows which noise dominates at each signal level.",
  inputs: { gain: 0.46, readNoise: 1.6, wellCapacity: 30000, prnu: 1 },
  results: ["noiseFloor", "readCrossover", "prnuCrossover", "dynamicRange"],
  steps(c) {
    return [
      `In the dark, read noise and quantization add in quadrature: √(1.6² + (K/√12)²) = ${c.output("noiseFloor")}.`,
      `Shot noise √S equals that floor at S = ${c.output("readCrossover")}. Above a few electrons the curve is ` +
        "shot-noise limited.",
      `PRNU noise grows as 0.01 S and overtakes √S at S = 1/PRNU² = ${c.output("prnuCrossover")}, a third of the full well.`,
      `The dynamic range is 20 log₁₀(full well/floor) = ${c.output("dynamicRange")}.`,
    ];
  },
  check(c) {
    const floor = Math.hypot(c.inputs.readNoise as number, (c.inputs.gain as number) / Math.sqrt(12));
    const prnu = (c.inputs.prnu as number) / 100;
    const dr = 20 * Math.log10((c.inputs.wellCapacity as number) / floor);
    return {
      text:
        `Floor² = ${c.value(floor ** 2, "e⁻", 3)} is the read crossover, 1/0.01² = ${c.value(1 / prnu ** 2, "e⁻")} the PRNU ` +
        `crossover, and 20 log₁₀(30 000/${c.value(floor, "", 3)}) = ${c.value(dr, "dB")}.`,
      pass: Math.abs(floor ** 2 / c.out("readCrossover") - 1) < 1e-9 && Math.abs(1 / prnu ** 2 / c.out("prnuCrossover") - 1) < 1e-9 &&
        Math.abs(dr / c.out("dynamicRange") - 1) < 1e-9,
    };
  },
});
