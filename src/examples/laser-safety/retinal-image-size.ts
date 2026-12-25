import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/retinal-image-size",
  title: "The end of a thick fibre is not a point",
  scenario:
    "808 nm light leaves a multimode fibre with a 0.6 mm core and spreads by 440 mrad. An eye looks at the fibre end from 10 cm, the closest distance at which it can focus. " +
    "Does the fibre count as a point source?",
  inputs: { wavelength: 808, beamDiam: 0.6, beamDivergence: 440, viewingDistance: 10 },
  results: ["alpha", "retinalDiameter", "ce"],
  steps(c) {
    return [
      `The eye sees the glowing fibre end under an angle of ${c.output("alpha")}. Up to 1.5 mrad a source counts as a point, so this one is extended.`,
      `Its image on the retina is ${c.output("retinalDiameter")} wide. The light spreads over a larger area than in the image of a point.`,
      `The retinal heating limit may therefore be raised by the factor C_E = ${c.output("ce")}.`,
      "That factor belongs to this distance and to the bare fibre end. Behind a collimating lens the beam is again close to a point source, and the factor falls towards 1.",
    ];
  },
  check(c) {
    const angle = (0.6 / Math.SQRT2 / 100) * 1e3;
    return {
      text:
        `63 % of a Gaussian beam lies within 0.6 mm/√2 = ${c.value(0.6 / Math.SQRT2, "mm")}. From 100 mm that is ${c.value(angle, "mrad")}, and divided by 1.5 mrad it gives ${c.value(angle / 1.5, "")}. ` +
        `The 17 mm eye images 0.6 mm at 100 mm to ${c.value((0.6 * 17 / 100) * 1e3, "µm")}.`,
      pass: Math.abs(angle / c.out("alpha") - 1) < 1e-3 && Math.abs(angle / 1.5 / c.out("ce") - 1) < 1e-3 && Math.abs(102 / c.out("retinalDiameter") - 1) < 1e-3,
    };
  },
});
