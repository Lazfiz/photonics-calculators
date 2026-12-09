import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polarizer-extinction",
  title: "Leakage through crossed polarizers 2° off",
  scenario:
    "A polarization microscope uses film polarizers with a 30 dB (1000:1) extinction ratio and 85 % pass transmission. " +
    "The analyzer is set by eye and sits 2° from crossed, at 88° to the polarizer.",
  inputs: { extinctionRatioDb: 30, transmissionPercent: 85, angleDeg: 88, numPolarizers: 1 },
  results: ["tPerp", "transmitted", "contrastDb"],
  steps(c) {
    return [
      `A 30 dB extinction ratio means the block axis passes T⊥ = T∥ / 1000 = ${c.output("tPerp")}.`,
      "At an angle θ from the pass axis the analyzer passes T∥ cos²θ + T⊥ sin²θ. At 88° that is " +
        `${c.output("transmitted")} of the light.`,
      `The contrast against the open position is ${c.output("contrastDb")}, ${c.value(30 - c.out("contrastDb"), "dB")} ` +
        "short of the rated extinction.",
    ];
  },
  check(c) {
    const theta = ((c.inputs.angleDeg as number) * Math.PI) / 180;
    const tPar = c.inputs.transmissionPercent as number;
    const t = tPar * Math.cos(theta) ** 2 + c.out("tPerp") * Math.sin(theta) ** 2;
    return {
      text:
        `85 % × cos²88° = ${c.value(tPar * Math.cos(theta) ** 2, "%")} from misalignment, plus ${c.output("tPerp")} from the ` +
        `polarizer itself, gives ${c.value(t, "%")}. The 2° error lets through more than the polarizer leaks.`,
      pass: Math.abs(t / c.out("transmitted") - 1) < 1e-9 && tPar * Math.cos(theta) ** 2 > c.out("tPerp"),
    };
  },
});
