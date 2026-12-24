import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/channel-photomultiplier",
  title: "Counting a weak glow for ten seconds",
  scenario:
    "A chemiluminescence reader sends 500 photons per second at 430 nm onto a channel photomultiplier. The tube has 20 % quantum efficiency and 20 dark counts per second. " +
    "How well is the glow known after 10 s, and is it better to count pulses or to measure the current?",
  inputs: { wavelength: 430, quantumEff: 0.2, channelGain: 1e6, excessNoise: 1.3, darkCountRate: 20, photonRate: 500, gateTime: 10, photonsPerPulse: 10 },
  results: ["photoelectronRate", "countingSnr", "analogSnr", "signalCurrent"],
  steps(c) {
    return [
      `One photon in five frees an electron, ${c.value(c.out("photoelectronRate"), "per second")}.`,
      `Counting for 10 s gives a signal-to-noise ratio of ${c.output("countingSnr")}. The glow is known to ${c.value(100 / c.out("countingSnr"), "%", 2)}.`,
      `The tube also delivers a current of ${c.value(c.out("signalCurrent") * 1e12, "pA")}. Its ratio is lower, ${c.output("analogSnr")}, because the size of the pulses varies from one electron to the next.`,
      `A count ignores the pulse size, so counting wins. A precision of 1 % would take ${c.value((10 * (100 / c.out("countingSnr")) ** 2) / 60, "minutes", 2)}.`,
    ];
  },
  check(c) {
    const signal = 500 * 0.2 * 10, dark = 20 * 10;
    return {
      text:
        `In 10 s there are ${c.value(signal, "")} signal counts and ${c.value(dark, "")} dark counts. Their sum scatters by √1200 = ${c.value(Math.sqrt(signal + dark), "")}, and 1000 divided by that is ${c.value(signal / Math.sqrt(signal + dark), "")}. ` +
        `The two ratios differ by √1.3 = ${c.value(Math.sqrt(1.3), "")}.`,
      pass: Math.abs(signal / Math.sqrt(signal + dark) / c.out("countingSnr") - 1) < 1e-9 && Math.abs(c.out("countingSnr") / c.out("analogSnr") / Math.sqrt(1.3) - 1) < 1e-9,
    };
  },
});
