import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/solid-state-laser-resonator",
  title: "Nd:YAG rod in a short resonator",
  scenario:
    "A Nd:YAG rod, 10 mm long and 3 mm thick, absorbs 15 W of diode light at 808 nm. The resonator is 150 mm long, with a flat mirror and a 95 % output coupler of 200 mm radius. " +
    "What power comes out at 1064 nm, and in what kind of beam?",
  inputs: { pump: 15, R_oc: 0.95 },
  results: ["outputPower", "thresholdPump", "slopeEfficiency", "rodSpot"],
  steps(c) {
    return [
      `The laser starts at ${c.output("thresholdPump")} of absorbed power. Each further watt gives ${c.value(c.out("slopeEfficiency") / 100, "W")} of light.`,
      `At 15 W the output is ${c.output("outputPower")}.`,
      `This counts the whole rod as used. The fundamental mode has a radius of only ${c.output("rodSpot")} in a rod of 1.5 mm radius, so the light comes out in many modes.`,
      "For a clean beam the pump must be focused to the size of the mode. The threshold then drops a lot, but the heat sits in a small spot and acts as a lens.",
    ];
  },
  check(c) {
    const delta = -Math.log(0.95 * 0.999) + 2 * 0.001 * 1;
    const isat = c.out("saturationIntensity") * 1e3;
    const threshold = (isat * Math.PI * 0.15 ** 2 * (delta / 2)) / (808 / 1064);
    const slope = (808 / 1064) * (-Math.log(0.95) / delta);
    return {
      text:
        `The losses add up to ${c.value(100 * delta, "%")} per round trip. At threshold the rod stores a gain of half of that, which takes I_sat × rod area × ${c.value(delta / 2, "")} / (808/1064) = ${c.value(threshold, "W")}. ` +
        `The slope is 808/1064 times the share of the loss that is useful output, ${c.value(100 * slope, "%")}.`,
      pass: Math.abs(threshold / c.out("thresholdPump") - 1) < 0.005 && Math.abs(slope * 100 / c.out("slopeEfficiency") - 1) < 0.01,
    };
  },
});
