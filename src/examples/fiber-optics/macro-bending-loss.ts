import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/macro-bending-loss",
  title: "Three tight turns in a small module",
  scenario:
    "A module has room for only 10 mm bend radius. Three turns of standard single-mode fibre are to be stored in it, with " +
    "1550 nm light. Can the loss be tolerated?",
  inputs: { bendRadius: 10, wavelength: 1550, coreRadius: 4.1, coreNA: 0.1246, coreIndex: 1.4494, numBends: 3, elastoOptic: 1 },
  results: ["perTurn", "total", "V", "mfd"],
  steps(c) {
    return [
      `At 1550 nm the fibre has V = ${c.output("V")} and a mode field of ${c.output("mfd")}. The mode is weakly held, so ` +
        "its outer edge leaks away in a bend.",
      `Bent to 10 mm it loses ${c.output("dBPerMetre")}, or ${c.output("perTurn")} per turn.`,
      `Three turns cost ${c.output("total")}, ${c.value((1 - 10 ** (-c.out("total") / 10)) * 100, "%")} of the light. The ` +
        "loss changes exponentially with radius, so a somewhat larger spool, or a bend-insensitive fibre, removes most of it.",
    ];
  },
  check(c) {
    const length = (3 * 2 * Math.PI * (c.inputs.bendRadius as number)) / 1000;
    const loss = c.out("dBPerMetre") * length;
    const V = (2.4048 * c.out("cutoff")) / (c.inputs.wavelength as number);
    return {
      text:
        `Three turns hold ${c.value(length * 100, "cm")} of fibre, and at ${c.output("dBPerMetre")} that is ${c.value(loss, "dB")}. The ` +
        `cutoff wavelength of ${c.output("cutoff", 4)} gives V = 2.405 × λ_c/λ = ${c.value(V, "")}: single-mode, as the model assumes.`,
      pass: Math.abs(loss / c.out("total") - 1) < 1e-9 && Math.abs(V / c.out("V") - 1) < 1e-4 && V < 2.405,
    };
  },
});
