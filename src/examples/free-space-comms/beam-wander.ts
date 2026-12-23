import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/beam-wander",
  title: "Beam wander on a 3 km rooftop link",
  scenario:
    "A 1550 nm link between two roofs, 3 km apart, sends a beam of 2.5 cm radius. The turbulence is moderate, Cn² = 3 × 10⁻¹⁵ m^(−2/3). " +
    "Large eddies push the whole beam around. Does it stay on the receiver?",
  inputs: { cn2: 3e-15, pathLength: 3, beamRadius: 2.5 },
  results: ["rmsWander", "angularWander", "beamRadiusAtRx", "lossDb"],
  steps(c) {
    return [
      `The centre of the beam wanders by ${c.output("rmsWander")} rms at the receiver, an angle of ${c.output("angularWander")}.`,
      `The beam itself has spread to a radius of ${c.output("beamRadiusAtRx")}. The wander is ${c.value(c.out("rmsWander") / c.out("beamRadiusAtRx"), "", 2)} of that, so the beam rarely misses the receiver.`,
      `On average it costs ${c.output("lossDb")} on the axis.`,
      "A wider beam wanders less, but only with the sixth root of its size. The wander is slow, so a steering mirror that follows it removes most of the loss.",
    ];
  },
  check(c) {
    const variance = 2.42 * 3e-15 * 3000 ** 3 * 0.025 ** (-1 / 3) * c.out("diffractionFactor");
    const ratio = c.out("rmsWander") / c.out("beamRadiusAtRx");
    const loss = 10 * Math.log10(1 + 2 * ratio ** 2);
    return {
      text:
        `The rule 2.42 Cn² L³ W₀^(−1/3), with ${c.output("diffractionFactor")} for the spreading, gives √${c.value(variance * 1e4, "cm²")} = ${c.value(100 * Math.sqrt(variance), "cm")}. ` +
        `Averaged over a wander of ${c.value(ratio, "", 2)} beam radii, a Gaussian beam loses ${c.value(loss, "dB")} on the axis.`,
      pass: Math.abs((100 * Math.sqrt(variance)) / c.out("rmsWander") - 1) < 0.003 && Math.abs(loss / c.out("lossDb") - 1) < 0.01,
    };
  },
});
