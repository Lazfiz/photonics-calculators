import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/bpsk-qpsk",
  title: "Sensitivity of a coherent 10 Gb/s QPSK receiver",
  scenario:
    "A coherent terminal sends 10 Gb/s as QPSK at 1550 nm. The heterodyne receiver has photodiodes with a quantum efficiency of 0.8 and gets −40 dBm. " +
    "The link must reach a bit error rate of 1 in 10⁹ without error correction. Is the power enough?",
  inputs: { modulation: "QPSK", ebn0dB: 12.55, dataRate: 10, rxPower: -40, eta: 0.8 },
  results: ["ber", "requiredPower", "photonsPerBit", "margin"],
  steps(c) {
    return [
      `An E_b/N₀ of ${c.input("ebn0dB")} gives a bit error rate of ${c.output("ber")}, which is the target.`,
      `With shot noise alone this takes ${c.output("photonsPerBit")} photons per bit, or ${c.output("requiredPower")}.`,
      `The −40 dBm leave a margin of ${c.output("margin")}. A real receiver loses part of it to amplifier noise, laser linewidth and optics.`,
      `QPSK carries two bits per symbol, so ${c.output("symbolRate")} is enough. BPSK needs the same photons per bit but twice the bandwidth.`,
    ];
  },
  check(c) {
    const x = 10 ** 1.255;
    const tail = (Math.exp(-x) / (2 * Math.sqrt(Math.PI * x))) * (1 - 1 / (2 * x));
    return {
      text:
        `12.55 dB is a factor of ${c.value(x, "")}. Divided by the efficiency of 0.8, that is ${c.value(x / 0.8, "photons")} per bit. ` +
        `For so small an error rate the tail formula e^(−x)/(2√(πx)) · (1 − 1/(2x)) holds and gives ${c.value(tail, "")}.`,
      pass: Math.abs(x / 0.8 / c.out("photonsPerBit") - 1) < 1e-3 && Math.abs(tail / c.out("ber") - 1) < 0.01,
    };
  },
});
