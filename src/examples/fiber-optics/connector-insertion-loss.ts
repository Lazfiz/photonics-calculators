import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/connector-insertion-loss",
  title: "A single-mode connector that isn't fully seated: a 1 µm air gap",
  scenario:
    "An OTDR trace at 1550 nm shows a reflective event at a patch panel. A likely cause is a connector that isn't fully " +
    "latched, which leaves a small air gap between the ferrules. The calculation takes a 1 µm gap, with a 0.3 µm offset " +
    "and a 0.1° tilt.",
  inputs: {
    numConnectors: 1, fiberCoreDiam: 10.4, lateralOffset: 0.3, angularMisalign: 0.1, gapDistance: 1, refractiveIndex: 1.447,
    gapIndex: 1, wavelength: 1550, ilGrade: "C", rlGrade: "2",
  },
  results: ["lateralLoss", "gapLoss", "totalLoss", "jointReturnLoss"],
  steps(c) {
    return [
      `Offset and tilt alone cost ${c.output("lateralLoss")} and ${c.output("angularLoss")}: a well-made joint.`,
      "The gap adds two glass–air surfaces, which form a weak etalon, and the beam spreads as it crosses the gap. " +
        `Together that is ${c.output("gapLoss")}, so the connector loses ${c.output("totalLoss")}.`,
      `The etalon reflects back towards the source: the return loss is ${c.output("jointReturnLoss")}, against the ` +
        `${c.output("rlGradeMin")} a grade 2 connector must reach. That is the OTDR event.`,
    ];
  },
  check(c) {
    const n = c.inputs.refractiveIndex as number;
    const r0 = ((n - 1) / (n + 1)) ** 2;
    const phi = (2 * Math.PI * (c.inputs.gapDistance as number) * 1e3) / (c.inputs.wavelength as number);
    const s = 4 * r0 * Math.sin(phi) ** 2;
    const rl = -10 * Math.log10(s / ((1 - r0) ** 2 + s));
    return {
      text:
        `A plane-wave Airy etalon with ${c.value(100 * r0, "%", 3)} per face and a ${c.input("gapDistance")} gap reflects ` +
        `${c.value(100 * s / ((1 - r0) ** 2 + s), "%", 3)}, a return loss of ${c.value(rl, "dB")}. The reflection doesn't ` +
        "grow steadily with the gap: it vanishes where the gap is a whole number of half waves (0.775 µm, 1.55 µm …).",
      pass: Math.abs(rl - c.out("jointReturnLoss")) < 0.05 && c.out("jointReturnLoss") < c.out("rlGradeMin"),
    };
  },
});
