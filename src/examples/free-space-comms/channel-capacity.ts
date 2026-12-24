import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/channel-capacity",
  title: "Can the link go from QPSK to 16QAM?",
  scenario:
    "A 10 GHz optical channel arrives with a signal-to-noise ratio of 16 dB. It runs QPSK today. " +
    "The error correction has 7 % overhead and accepts a bit error rate of up to 3.8 × 10⁻³. Would 16QAM work?",
  inputs: { modulation: "16QAM", bandwidth: 10, snrDB: 16 },
  results: ["uncodedBer", "requiredSnr", "netRate", "capacity"],
  steps(c) {
    return [
      `16QAM makes ${c.output("uncodedBer")} errors per bit at 16 dB, which the code can still correct.`,
      `It needs ${c.output("requiredSnr")}, so only ${c.value((c.inputs.snrDB as number) - c.out("requiredSnr"), "dB")} are left in reserve.`,
      `The net rate is ${c.output("netRate")}, twice that of QPSK. The Shannon limit for this channel is ${c.output("capacity")}.`,
      "Through the atmosphere such a small reserve is gone in the first fade. 16QAM then pays off only if the link can switch back to QPSK, or if a stronger code is used.",
    ];
  },
  check(c) {
    const x = Math.sqrt(10 ** 1.6 / 5);
    const q = (Math.exp((-x * x) / 2) / (x * Math.sqrt(2 * Math.PI))) * (1 - 1 / x ** 2 + 3 / x ** 4);
    const net = (10 * 4) / 1.07;
    return {
      text:
        `Four bits per symbol at 10 Gbaud, less the 7 % overhead, are ${c.value(net, "Gb/s")}. In 16QAM the border to the next symbol lies √(SNR/5) = ${c.value(x, "")} noise units away. ` +
        `Three quarters of that tail probability are ${c.value(0.75 * q, "", 2)} errors per bit.`,
      pass: Math.abs(net / c.out("netRate") - 1) < 1e-9 && Math.abs((0.75 * q) / c.out("uncodedBer") - 1) < 0.05,
    };
  },
});
