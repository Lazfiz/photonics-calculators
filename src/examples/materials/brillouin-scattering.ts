import { c as C } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/brillouin-scattering",
  title: "Brillouin shift and gain in silica fibre at 1550 nm",
  scenario:
    "A narrow-linewidth 1550 nm laser drives a long silica fibre, and power comes back from stimulated Brillouin " +
    "scattering. Where does the backscattered Stokes light sit, and how strong is the gain? The measured Brillouin " +
    "linewidth is 20 MHz.",
  inputs: { material: "fused-silica", wavelength: 1550, linewidth: 20 },
  results: ["brillouinShift", ["stokesWavelength", 7], "peakGain", "phononLifetime"],
  steps(c) {
    return [
      `The light scatters off an acoustic wave half its own wavelength in the glass, Λ = λ/(2n) = ` +
        `${c.output("acousticWavelength")}.`,
      `That sound wave moves at v_A, so the backscattered light is shifted down by ν_B = 2nv_A/λ = ` +
        `${c.output("brillouinShift")}, to ${c.output("stokesWavelength", 7)}.`,
      `The peak gain is ${c.output("peakGain")}, a few hundred times the Raman gain of silica, over a band only as ` +
        `wide as the 20 MHz linewidth. The phonons live ${c.output("phononLifetime")}.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const nu = C / lambda;
    const shifted = C / (nu - c.out("brillouinShift") * 1e9) * 1e9;
    const tau = 1 / (2 * Math.PI * (c.inputs.linewidth as number) * 1e6) * 1e9;
    return {
      text:
        `Subtracting ${c.output("brillouinShift")} from the ${c.value(nu / 1e12, "THz", 6)} pump gives ` +
        `${c.value(shifted, "nm", 7)}, about 0.09 nm longer; 1/(2π × 20 MHz) = ${c.value(tau, "ns")}.`,
      pass: Math.abs(shifted / c.out("stokesWavelength") - 1) < 1e-9 && Math.abs(tau / c.out("phononLifetime") - 1) < 1e-9,
    };
  },
});
