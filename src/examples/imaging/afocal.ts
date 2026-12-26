import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/afocal",
  title: "Widening a laser beam four times",
  scenario:
    "A 2 mm laser beam is to be widened with two lenses of 50 and 200 mm focal length, so that it spreads less on a long path. " +
    "How far apart do the lenses have to be, and what does it bring?",
  inputs: { f1Mm: 50, f2Mm: 200, separationMm: 250, beamDiameterMm: 2, objectAngleDeg: 0.1 },
  results: ["afocalSpacing", "outputBeam", "magnification", "outputAngle"],
  steps(c) {
    return [
      `The lenses stand f₁ + f₂ = ${c.output("afocalSpacing")} apart. The first one focuses the beam, the second one makes it parallel again.`,
      `The beam leaves with a diameter of ${c.output("outputBeam")}, wider by f₂/f₁ = 4.`,
      `Angles shrink by the same factor. Light that enters tilted by 0.1° leaves at ${c.output("outputAngle")}, and the minus sign means that it is turned over. The beam also spreads four times less.`,
      "Between the lenses the beam comes to a small, bright focus. Strong pulses can create a spark in the air there. A diverging first lens avoids that and makes the set-up shorter.",
    ];
  },
  check(c) {
    return {
      text:
        `On both sides of the focus the beam forms two similar triangles: 2 mm over 50 mm on one side, ${c.value((2 * 200) / 50, "mm")} over 200 mm on the other. ` +
        `Diameter times angle stays the same, 2 × 0.1 = ${c.value(0.2, "mm·°")} before and ${c.value(c.out("outputBeam") * Math.abs(c.out("outputAngle")), "mm·°")} after.`,
      pass: Math.abs((2 * 200) / 50 / c.out("outputBeam") - 1) < 1e-9 && Math.abs((c.out("outputBeam") * Math.abs(c.out("outputAngle"))) / 0.2 - 1) < 1e-3,
    };
  },
});
