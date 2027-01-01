import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/pump-combiner",
  title: "Six 140 W pump diodes into one fibre",
  scenario:
    "A fibre laser is pumped by six diode modules of 140 W, each on a 200/220 µm fibre with an NA of 0.22. A tapered combiner feeds them into a 400 µm pump cladding with an NA of 0.46. " +
    "It passes 97 % of the pump. Does the light fit, and how much heat stays in the combiner?",
  inputs: { pumpPowerPerPort: 140, combinerEfficiency: 97, signalInsertionLoss: 0.3 },
  results: ["pumpOut", "pumpLost", "etendueUsed", "naTaper", ["maxPorts", 2]],
  steps(c) {
    return [
      `Of ${c.output("pumpIn")} going in, ${c.output("pumpOut")} comes out. The other ${c.output("pumpLost")} heats the combiner, which therefore needs a cooled mount.`,
      `The taper squeezes the bundle by a factor of ${c.output("taperRatio")}. Diameter times NA is preserved, so the NA of the pump light grows to ${c.output("naTaper")}, below the 0.46 of the cladding.`,
      `The light uses ${c.output("etendueUsed")} of what the cladding can carry. In theory ${c.value(c.out("maxPorts"), "ports", 2)} would fit; a round bundle with a signal fibre in the middle holds six.`,
      `The signal fibre passes ${c.output("signalTransmission")} of its light.`,
    ];
  },
  check(c) {
    const byHand = (6 * (200 * 0.22) ** 2) / (400 * 0.46) ** 2;
    return {
      text:
        `Six cores of (200 µm × 0.22)² against (400 µm × 0.46)² is ${c.value(100 * byHand, "%")}. Seven fibres of 220 µm fused into one rod are 220 × √7 = ${c.value(220 * Math.sqrt(7), "µm")} wide, and 0.22 × ${c.value(220 * Math.sqrt(7), "")}/400 is ${c.value((0.22 * 220 * Math.sqrt(7)) / 400, "")}.`,
      pass: Math.abs((100 * byHand) / c.out("etendueUsed") - 1) < 1e-6 && Math.abs((0.22 * 220 * Math.sqrt(7)) / 400 / c.out("naTaper") - 1) < 1e-6,
    };
  },
});
