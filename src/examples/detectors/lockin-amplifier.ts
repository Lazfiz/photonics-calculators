import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/lockin-amplifier",
  title: "Recovering half a microvolt from a chopped beam",
  scenario:
    "A chopped beam gives a 0.5 µV signal at 1370 Hz, buried in 20 nV/√Hz of amplifier noise over 10 kHz. A lock-in with " +
    "a 0.3 s time constant and a two-pole filter follows the chopper.",
  inputs: {
    filter: "rc", reference: "sine", signalFreq: 1370, refFreq: 1370, phaseShift: 0, signalAmp: 0.5, noiseDensity: 20,
    inputBandwidth: 10000, timeConstant: 0.3, filterOrder: 2,
  },
  results: ["snrInput", "enbw", "outputSignal", "outputNoise", "snrOutput"],
  steps(c) {
    return [
      `Before the lock-in the signal is ${c.output("snrInput")} of the noise: invisible on an oscilloscope.`,
      `Two RC poles of 0.3 s pass a noise band of 1/(8τ) = ${c.output("enbw")} around 1370 Hz.`,
      `The output reads the rms signal, 0.5 µV/√2 = ${c.output("outputSignal")}, with ${c.output("outputNoise")} of noise. ` +
        `The SNR is ${c.output("snrOutput")}.`,
      "The price is speed: the output needs several time constants, a few seconds, to settle after each change.",
    ];
  },
  check(c) {
    const averages = (c.inputs.inputBandwidth as number) / c.out("enbw");
    const gain = Math.sqrt(averages);
    return {
      text:
        `Narrowing the noise band from 10 kHz to ${c.output("enbw")} is a factor of ${c.value(averages, "")}. Noise falls as its square ` +
        `root, ${c.value(gain, "")}, and ${c.output("snrInput")} × ${c.value(gain, "")} = ${c.value(c.out("snrInput") * gain, "")}.`,
      pass: Math.abs((c.out("snrInput") * gain) / c.out("snrOutput") - 1) < 1e-9,
    };
  },
});
