import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/em-gain",
  title: "Electron multiplication or a quiet camera for 2 electrons per pixel",
  scenario:
    "Single molecules give about 2 e⁻ per pixel and frame. One camera multiplies electrons 300 times before a 50 e⁻ amplifier; the " +
    "other reads directly with 1.6 e⁻ of noise. Which one shows the molecules better?",
  inputs: { emGain: 300, inputSignal: 2, clockInducedCharge: 0.002, readNoise: 50, stages: 604, conventionalReadNoise: 1.6 },
  results: ["effectiveRead", "snrWithEm", "snrConventional", "crossover"],
  steps(c) {
    return [
      `Seen from the input, the gain shrinks the read noise to 50/300 = ${c.output("effectiveRead")}.`,
      `The price is an excess noise factor F² of ${c.output("enf2")}: multiplication is random, as if half the electrons were lost.`,
      `At 2 e⁻ the multiplying camera reaches an SNR of ${c.output("snrWithEm")}, the direct one ${c.output("snrConventional")}. The two are close.`,
      `They are equal at ${c.output("crossover")}. For anything brighter the quiet camera wins, for anything dimmer the multiplying one.`,
    ];
  },
  check(c) {
    const S = c.out("crossover"), cic = c.inputs.clockInducedCharge as number;
    const em = S / Math.sqrt(c.out("enf2") * (S + cic) + (50 / 300) ** 2);
    const direct = S / Math.sqrt(S + cic + 1.6 ** 2);
    return {
      text:
        `At the crossover the SNR works out as ${c.value(em, "")} with multiplication and ${c.value(direct, "")} without. Both are below the ` +
        `shot-noise limit √${c.value(S, "")} = ${c.value(Math.sqrt(S), "")}.`,
      pass: Math.abs(em / direct - 1) < 1e-6 && em < Math.sqrt(S) && c.out("snrWithEm") > c.out("snrConventional"),
    };
  },
});
