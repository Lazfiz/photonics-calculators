import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/blue-light-hazard",
  title: "Stray light from a blue laser projector",
  scenario:
    "A blue 450 nm laser diode sits in a projector. A faulty mirror sends a stray beam of 0.5 mW, 7 mm wide, into the room. " +
    "How long may an eye look into it before the blue light limit is reached?",
  inputs: { wavelength: 450, power: 0.0005, beamDiam: 7 },
  results: ["weight", "blueIrradiance", "maxExposure", "riskGroup"],
  steps(c) {
    return [
      `Blue light harms the retina by a chemical reaction. At 450 nm it counts with a weight of ${c.output("weight")}, close to the maximum.`,
      `The beam puts ${c.output("blueIrradiance")} of weighted light on the eye.`,
      `The limit is a dose, so it is a matter of time: ${c.output("maxExposure")} use it up. A blink comes much sooner. But repeated glances add up, and the limit is far too short for work in the room.`,
      "The lamp standard would put this light into risk group 2. The limit for burns of the retina is separate and is not checked here. The mirror has to be repaired.",
    ];
  },
  check(c) {
    const E = (0.94 * 0.5e-3) / ((Math.PI / 4) * 7e-3 ** 2);
    return {
      text:
        `0.5 mW on a circle of 7 mm is ${c.value(E / 0.94, "W/m²")}, or ${c.value(E, "W/m²")} with the weight. The limit for a small source is 100 J/m², and 100 divided by ${c.value(E, "")} is ${c.value(100 / E, "s")}.`,
      pass: Math.abs(E / c.out("blueIrradiance") - 1) < 1e-6 && Math.abs(100 / E / c.out("maxExposure") - 1) < 1e-6,
    };
  },
});
