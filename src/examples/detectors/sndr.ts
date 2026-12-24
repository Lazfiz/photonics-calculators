import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/sndr",
  title: "How many bits does a 14-bit digitizer deliver?",
  scenario:
    "A 14-bit digitizer records a full-scale sine. The spectrum shows noise at 4 × 10⁻⁸ and distortion at 10⁻⁸ of the signal power. " +
    "How many of the 14 bits carry information?",
  inputs: { signalPower: 1, noisePower: 4e-8, distortionPower: 1e-8, bits: 14 },
  results: ["snr", "thd", "sinadQuantized", "enob"],
  steps(c) {
    return [
      `The signal stands ${c.output("snr")} above the noise, and the distortion lies at ${c.output("thd")}.`,
      `An ideal 14-bit converter would reach ${c.output("sqnr")}. Its rounding adds little here.`,
      `Noise, distortion and rounding together leave ${c.output("sinadQuantized")}. That equals ${c.output("enob")}.`,
      `About ${c.value(14 - c.out("enob"), "bits", 2)} are lost, mostly to noise. Averaging recovers part of them. It does not remove the distortion, which repeats in every record.`,
    ];
  },
  check(c) {
    const rounding = 10 ** (-c.out("sqnr") / 10), sum = 4e-8 + 1e-8 + rounding;
    const enob = (-10 * Math.log10(sum) - 1.76) / 6.02;
    return {
      text:
        `The three powers are 4 × 10⁻⁸, 10⁻⁸ and ${c.value(rounding, "")} for the rounding. Their sum, ${c.value(sum, "")}, lies ${c.value(-10 * Math.log10(sum), "dB")} below the signal. ` +
        `(${c.value(-10 * Math.log10(sum), "")} − 1.76)/6.02 = ${c.value(enob, "bits")}.`,
      pass: Math.abs(enob - c.out("enob")) < 0.01 && c.out("enob") < 14,
    };
  },
});
