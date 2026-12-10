import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/boxcar-integrator",
  title: "Gating a 15 ns photodiode pulse at 1 kHz",
  scenario:
    "A 1 kHz Q-switched laser gives 15 ns (FWHM) pulses that reach a photodiode amplifier at 5 mV peak. The amplifier has " +
    "50 nV/√Hz of input noise over 200 MHz. A boxcar averager with a 20 ns gate centred on the pulse averages 1000 shots.",
  inputs: {
    gateWidth: 20, pulseWidth: 15, gateDelay: 0, signalPeak: 5, noiseDensity: 50, inputBandwidth: 200, repRate: 1000, averages: 1000,
  },
  results: ["snrSingle", "snrAveraged", "measureTime", "optimalGate"],
  steps(c) {
    return [
      `Ungated, the noise over the full 200 MHz is e_n√B = ${c.output("inputNoise")} rms. The 20 ns gate only averages ` +
        `the noise within it, ${c.output("gateNoise")} rms.`,
      `Over the gate the Gaussian pulse averages to ${c.output("gateSignal")}, so one shot gives SNR ${c.output("snrSingle")}.`,
      `Averaging ${c.input("averages")} shots, which takes ${c.output("measureTime")}, raises it to ${c.output("snrAveraged")}.`,
      `A narrower gate keeps less noise but also less pulse. The best balance is ${c.output("optimalGate")}, ` +
        `${c.output("optimalGateRatio")} times the FWHM, close to the 20 ns used.`,
    ];
  },
  check(c) {
    const n = c.inputs.averages as number;
    const gain = c.out("snrAveraged") / c.out("snrSingle");
    return {
      text:
        `Uncorrelated noise averages down as √N: ${c.output("snrAveraged")} / ${c.output("snrSingle")} = ${c.value(gain, "")}, ` +
        `which is √${n}. The gate-averaged signal stays below the ${c.input("signalPeak")} peak, as it must for a gate wider ` +
        "than the pulse top.",
      pass: Math.abs(gain - Math.sqrt(n)) < 1e-6 && c.out("gateSignal") < (c.inputs.signalPeak as number),
    };
  },
});
