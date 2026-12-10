import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/stokes",
  title: "Reading a polarimeter after a fibre with a broadband source",
  scenario:
    "A superluminescent diode feeds a length of single-mode fibre, and a polarimeter at the far end reads the normalised " +
    "Stokes parameters S₁ = 0.6, S₂ = 0.3 and S₃ = −0.5. Before setting a waveplate, the user wants the degree of " +
    "polarization and the shape of the polarization ellipse.",
  inputs: { I: 1, Q: 0.6, U: 0.3, V: -0.5 },
  results: ["dop", "dolp", "psi", "chi"],
  steps(c) {
    return [
      `The degree of polarization is √(S₁² + S₂² + S₃²)/S₀ = ${c.output("dop")}. The rest of the light is unpolarized: ` +
        "the source is broadband, and the fibre's birefringence scrambles its wavelengths differently.",
      `The linear part is √(S₁² + S₂²)/S₀ = ${c.output("dolp")}, the circular part S₃/S₀ = ${c.output("docp")}.`,
      `The ellipse's major axis is at ψ = ½ atan2(S₂, S₁) = ${c.output("psi")}, and its ellipticity angle is ` +
        `χ = ½ arcsin(S₃/√(S₁² + S₂² + S₃²)) = ${c.output("chi")}. χ is negative, so the light is left-handed ` +
        "(Goldstein's convention), with an axis ratio of " + `${c.output("axisRatio")}.`,
    ];
  },
  check(c) {
    const p = c.out("dop");
    const psi = (c.out("psi") * Math.PI) / 180;
    const chi = (c.out("chi") * Math.PI) / 180;
    const [q, u, v] = [p * Math.cos(2 * chi) * Math.cos(2 * psi), p * Math.cos(2 * chi) * Math.sin(2 * psi), p * Math.sin(2 * chi)];
    return {
      text:
        `Rebuilding the vector from the angles, p cos 2χ cos 2ψ, p cos 2χ sin 2ψ and p sin 2χ give ${c.value(q, "", 3)}, ` +
        `${c.value(u, "", 3)} and ${c.value(v, "", 3)}: the Stokes parameters entered.`,
      pass: Math.abs(q - (c.inputs.Q as number)) < 1e-9 && Math.abs(u - (c.inputs.U as number)) < 1e-9 &&
        Math.abs(v - (c.inputs.V as number)) < 1e-9,
    };
  },
});
