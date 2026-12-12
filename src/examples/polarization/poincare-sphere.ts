import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/poincare-sphere",
  title: "Placing an elliptical state on the Poincaré sphere",
  scenario:
    "A polarimeter reports fully polarized light whose ellipse is tilted 30° from horizontal, with an ellipticity angle " +
    "of 20° (right-handed). Where does that state sit on the Poincaré sphere?",
  inputs: { thetaDeg: 30, chiDeg: 20, amplitude: 1 },
  results: ["Q", "U", "V", "dop"],
  steps(c) {
    return [
      "On the sphere the state sits at longitude 2ψ = 60° and latitude 2χ = 40°: angles on the sphere are twice " +
        "the angles of the ellipse.",
      `Its normalized Stokes parameters are S₁ = cos 2χ cos 2ψ = ${c.output("Q")}, S₂ = cos 2χ sin 2ψ = ` +
        `${c.output("U")} and S₃ = sin 2χ = ${c.output("V")}.`,
      `The point lies on the surface, with a degree of polarization of ${c.output("dop")}, in the upper ` +
        "(right-handed) hemisphere.",
    ];
  },
  check(c) {
    const rad = Math.PI / 180;
    const chi = (c.inputs.chiDeg as number) * rad, psi = (c.inputs.thetaDeg as number) * rad;
    const s1 = Math.cos(2 * chi) * Math.cos(2 * psi), s2 = Math.cos(2 * chi) * Math.sin(2 * psi), s3 = Math.sin(2 * chi);
    return {
      text:
        `cos 40° cos 60° = ${c.value(s1, "", 3)}, cos 40° sin 60° = ${c.value(s2, "", 3)}, sin 40° = ${c.value(s3, "", 3)}, ` +
        `and ${c.value(s1, "", 3)}² + ${c.value(s2, "", 3)}² + ${c.value(s3, "", 3)}² = ${c.value(s1 * s1 + s2 * s2 + s3 * s3, "", 3)}.`,
      pass: Math.abs(s1 - c.out("Q")) < 1e-9 && Math.abs(s2 - c.out("U")) < 1e-9 && Math.abs(s3 - c.out("V")) < 1e-9,
    };
  },
});
