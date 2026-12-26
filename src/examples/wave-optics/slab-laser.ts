import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/slab-laser",
  title: "Why the beam zigzags through a slab",
  scenario:
    "A Nd:YAG slab of 20 × 3 × 80 mm absorbs 500 W of pump light and is cooled on its two large faces. The laser beam crosses the thickness ten times on its way. " +
    "What does it deliver, and what does the zigzag avoid?",
  inputs: { slabWidth: 20, slabHeight: 3, slabLength: 80, bounces: 10, pump: 500 },
  results: ["zigzagAngle", "thresholdPump", "outputPower", "centreRise", "thermalLens"],
  steps(c) {
    return [
      `The beam runs at ${c.output("zigzagAngle")} to the slab axis and is totally reflected at the cooled faces.`,
      `Threshold is at ${c.output("thresholdPump")} of absorbed pump light. At 500 W the slab delivers ${c.output("outputPower")}.`,
      `The middle of the slab is ${c.output("centreRise")} warmer than its faces. A beam going straight through would meet a lens of ${c.value(c.out("thermalLens") * 1e3, "mm")} focal length.`,
      "The zigzag beam passes warm and cool layers in turn, so every part of it sees the same average. That cancels this lens to first order. Bending of the slab and the edges still matter in practice.",
    ];
  },
  check(c) {
    const heat = 0.32 * 500, volume = 2 * 0.3 * 8;
    const incidence = 90 - c.out("zigzagAngle"), critical = (Math.asin(1 / 1.82) * 180) / Math.PI;
    return {
      text:
        `Of 500 W, ${c.value(heat, "W")} become heat. In ${c.value(volume, "cm³")} of crystal that is ${c.value(heat / volume, "W/cm³")}. Heat and output together stay below the pump power. ` +
        `The beam meets the faces at ${c.value(incidence, "°")}, far beyond the critical angle of ${c.value(critical, "°")}.`,
      pass: Math.abs(heat / volume / c.out("heatDensity") - 1) < 1e-9 && heat + c.out("outputPower") < 500 && incidence > critical,
    };
  },
});
