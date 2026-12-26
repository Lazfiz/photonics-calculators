import { CWDM_CHANNELS, silicaLossDbPerKm } from "../../physics/fiber-optics/silica-attenuation";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/low-water-peak",
  title: "Can the old cable carry all 18 channels?",
  scenario:
    "An operator wants to run 18 coarse WDM channels from 1271 to 1611 nm over 60 km. The transceivers allow 28 dB of fibre loss. " +
    "One route has modern low-water-peak fibre, the other an older cable with 0.8 dB/km of extra loss at 1383 nm.",
  inputs: { length: 60, ohLwp: 0.03, ohLegacy: 0.8 },
  results: ["at1383", "worstChannelLoss", "legacyAt1383", "legacyWorstChannelLoss", "legacyWorstChannelWavelength"],
  steps(c) {
    const old = { rayleighA: 0.85, geO2Fraction: 0.04, ohPeakDbPerKm: 0.8 };
    const lost = CWDM_CHANNELS.filter((lambda) => 60 * silicaLossDbPerKm(old, lambda).total > 28).map((lambda) => Math.round(lambda * 1e9));
    return [
      `In the modern fibre the water peak has almost gone: ${c.output("at1383")} at 1383 nm. The worst channel is the shortest one at ${c.output("worstChannelWavelength", 4)}, with ${c.output("worstChannelLoss")}. All 18 channels fit.`,
      `In the older cable the loss at the peak is ${c.output("legacyAt1383")}. The channel at ${c.output("legacyWorstChannelWavelength", 4)} loses ${c.output("legacyWorstChannelLoss")}, far more than the 28 dB.`,
      `The old route is still useful. Only the channels at ${lost.join(" and ")} nm are over the budget, and the other ${CWDM_CHANNELS.length - lost.length} fit.`,
      "The height of the peak differs from cable to cable. It should be measured before the channels are planned.",
    ];
  },
  check(c) {
    const difference = c.out("legacyAt1383") - c.out("at1383");
    return {
      text:
        `The two fibres differ only in water. At 1383 nm the losses are ${c.value(difference, "dB/km")} apart, which is 0.8 − 0.03. ` +
        `At 62.7 dB/km per ppm, 0.8 dB/km comes from ${c.value((0.8 / 62.7) * 1e3, "ppb")} of OH, about one part in 80 million.`,
      pass: Math.abs(difference - 0.77) < 1e-9 && Math.abs((0.8 / 62.7) * 1e3 / c.out("legacyOhContent") - 1) < 1e-6,
    };
  },
});
