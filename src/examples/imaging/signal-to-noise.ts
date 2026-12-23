import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/signal-to-noise",
  title: "Dim fluorescence on an sCMOS camera",
  scenario:
    "A labelled cell gives 200 signal photons per pixel in a 100 ms exposure, over 50 photons of background. The camera has " +
    "82 % quantum efficiency and 1.6 e⁻ read noise. The analysis needs an SNR of 30, so frames have to be averaged.",
  inputs: {
    binningMode: "charge", signalPhotons: 200, backgroundPhotons: 50, quantumEfficiency: 0.82, readNoise: 1.6, darkCurrent: 0.5,
    exposureTime: 100, binning: 1, numFrames: 1, targetSnr: 30,
  },
  results: ["signal", "noise", "snr", ["framesNeeded", 1]],
  steps(c) {
    return [
      `The sensor turns 200 photons into ${c.output("signal")} and the background into ${c.output("background")}.`,
      `Shot noise, dark charge and read noise add in quadrature to ${c.output("noise")}, so one frame has an SNR of ` +
        `${c.output("snr")}.`,
      `The signal's own shot noise is ${c.output("shareSignal")} of the variance and the read noise only ` +
        `${c.output("shareRead")}. A quieter camera would hardly help; more light or less background would.`,
      `Averaging N frames gains √N. An SNR of 30 takes ${c.output("framesNeeded", 1)}, or ` +
        `${c.value(c.out("framesNeeded") * 0.1, "s", 2)} of exposure.`,
    ];
  },
  check(c) {
    const ceiling = Math.sqrt(c.out("signal"));
    const n = c.out("framesNeeded");
    const reached = c.out("snr") * Math.sqrt(n);
    const oneLess = c.out("snr") * Math.sqrt(n - 1);
    return {
      text:
        `No camera can beat the shot noise of the signal, √${c.value(c.out("signal"), "")} = ${c.value(ceiling, "")}; the result is ` +
        `below it. ${c.value(n, "frames", 1)} give ${c.value(reached, "")} and one frame fewer gives ${c.value(oneLess, "")}, so the count is the smallest that works.`,
      pass: c.out("snr") < ceiling && reached >= 30 && oneLess < 30,
    };
  },
});
