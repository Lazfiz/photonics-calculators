import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/corneal-vs-retinal",
  title: "Which part of the eye limits a 1350 nm beam?",
  scenario:
    "A 1350 nm laser with a 3 mm beam is aligned on an open bench. The laser safety officer wants to know which part of the eye sets the limit for a look of 10 s into the beam.",
  inputs: { wavelength: 1350, exposureTime: 10, beamDiam: 3 },
  results: ["frontMaxPower", "retinaMaxPower", "retinalImageDiameter"],
  steps(c) {
    return [
      `The water in the eye absorbs most of the light at 1350 nm before it reaches the retina. The retinal limit alone would only be reached at ${c.value(c.out("retinaMaxPower") / 1e3, "W")}.`,
      `The absorbed light heats the cornea and the lens instead. Their limit is reached at ${c.output("frontMaxPower")}, ${c.value(c.out("retinaMaxPower") / c.out("frontMaxPower"), "times", 2)} lower.`,
      "The lower of the two always governs. Quoting only the retinal limit here would be a dangerous mistake.",
      "The number holds for one exposure of up to 10 s to a steady, direct beam. It says nothing about skin, repeated looks or pulses.",
    ];
  },
  check(c) {
    // ICNIRP 2013, Table 7: the skin limit 1.1·10⁴ C_A t^¼ J/m² with C_A = 5; the front of the eye is allowed twice that.
    const E = (2 * 1.1e4 * 5 * 10 ** 0.25) / 10;
    const inside = 1 - Math.exp(-2 * (3.5 / 3) ** 2);
    const P = (E * (Math.PI / 4) * 3.5e-3 ** 2) / inside;
    return {
      text:
        `ICNIRP allows the front of the eye twice the skin limit of 5.5 × 10⁴ t^¼ J/m². Over 10 s that is ${c.value(E / 1e3, "kW/m²")}, averaged over 3.5 mm. ` +
        `An opening of that size takes in ${c.value(100 * inside, "%")} of the 3 mm beam, which makes ${c.value(P * 1e3, "mW")}.`,
      pass: Math.abs((P * 1e3) / c.out("frontMaxPower") - 1) < 1e-3,
    };
  },
});
