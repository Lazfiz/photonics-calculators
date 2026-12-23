import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-amplifier",
  title: "Erbium booster with 300 mW of pump",
  scenario:
    "A booster amplifier raises 3 dBm at 1550 nm before a long link. It uses 14 m of erbium fibre with a 1.6 µm core radius and 7 × 10²⁴ ions per m³, " +
    "pumped with 300 mW at 980 nm. What comes out, and is the fibre the right length?",
  inputs: { fiberLength: 14, pumpPower: 300, inputPower: 3, dopantConc: 7e24, coreRadius: 1.6 },
  results: ["gain", "outputPower", "noiseFigure", "residualPump", "n2Out"],
  steps(c) {
    return [
      `The signal grows by ${c.output("gain")} to ${c.output("outputPower")}. A weak signal would gain more; this one is strong enough to use up the pump.`,
      `Only ${c.output("residualPump")} of the pump is left at the far end.`,
      `There ${c.output("n2Out")} of the ions are still excited. At 1550 nm this is the level where emission just balances absorption, so a longer fibre adds nothing.`,
      `The noise figure is ${c.output("noiseFigure")}, a little over the 3 dB limit of a high-gain amplifier.`,
      "Background loss and connectors are not included; a real amplifier gives somewhat less.",
    ];
  },
  check(c) {
    const signal = 10 ** (c.out("outputPower") / 10) - 10 ** 0.3;
    const pump = 300 - c.out("residualPump");
    const balance = 2.2 / (2.2 + 3);
    return {
      text:
        `Each pump photon yields at most one signal photon, so at most 980/1550 = ${c.value((100 * 980) / 1550, "%")} of the pump power can turn into signal. Here ` +
        `${c.value(signal, "mW")} from ${c.value(pump, "mW")} is ${c.value((100 * signal) / pump, "%")}. Emission balances absorption at σ_a/(σ_a + σ_e) = ${c.value(balance, "")}.`,
      pass: signal / pump < 980 / 1550 && signal / pump > 0.55 && Math.abs(c.out("n2Out") - balance) < 0.005,
    };
  },
});
