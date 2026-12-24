import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/back-illumination",
  title: "Is a back-illuminated camera worth it?",
  scenario:
    "A fluorescence microscope uses a monochrome camera with a peak quantum efficiency of 60 %. The back-illuminated version of the camera offers 95 %. " +
    "The images are limited by the shot noise of the light. How much is gained?",
  inputs: { fiQE: 0.6, biQE: 0.95, cfaTransmission: 1, microlensGain: 1, regime: "shot" },
  results: ["qeRatio", "snrGain", "snrGainDb"],
  steps(c) {
    return [
      `The new camera turns ${c.output("qeRatio")} as many photons into electrons.`,
      `Shot noise grows with the square root of the signal. The signal-to-noise ratio therefore improves by only √${c.value(c.out("qeRatio"), "")} = ${c.output("snrGain")}.`,
      `Kept at the old image quality, the exposure can drop to ${c.value(100 / c.out("qeRatio"), "%", 2)}. For living cells, less light is often the real gain.`,
      "In very dark images, where the read noise dominates, the full factor of the quantum efficiencies counts.",
    ];
  },
  check(c) {
    const snr = (qe: number) => (1000 * qe) / Math.sqrt(1000 * qe);
    return {
      text:
        `For 1000 photons per pixel the old camera collects 600 e⁻ with a noise of ${c.value(Math.sqrt(600), "e⁻")}, the new one 950 e⁻ with ${c.value(Math.sqrt(950), "e⁻")}. ` +
        `The ratios are ${c.value(snr(0.6), "")} and ${c.value(snr(0.95), "")}, a factor of ${c.value(snr(0.95) / snr(0.6), "")}.`,
      pass: Math.abs(snr(0.95) / snr(0.6) / c.out("snrGain") - 1) < 1e-9,
    };
  },
});
