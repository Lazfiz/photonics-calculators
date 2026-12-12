import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/attosecond-pulse",
  title: "High-harmonic cutoff in neon with a 5 fs, 800 nm driver",
  scenario:
    "A few-cycle Ti:sapphire pulse (800 nm, 5 fs) is focused to 5 × 10¹⁴ W/cm² in a neon gas cell to make attosecond " +
    "pulses. A metal filter passes photons above 60 eV. Where is the harmonic cutoff, and how short can the pulse be?",
  inputs: { gas: "neon", wavelength: 800, duration: 5, intensity: 5e14, filterEdge: 60 },
  results: ["ponderomotive", "cutoff", ["highestHarmonic", 2], "fourierLimit"],
  steps(c) {
    return [
      `A free electron in the field oscillates with the ponderomotive energy U_p = ${c.output("ponderomotive")}.`,
      `Electrons that tunnel out and recollide carry at most 3.17 U_p, so the cutoff photon energy is I_p + 3.17 U_p = ` +
        `${c.output("cutoff")}: up to harmonic ${c.output("highestHarmonic", 2)}.`,
      `The Keldysh parameter is ${c.output("keldysh")}, below 1, so the atom ionizes by tunnelling, as the model assumes.`,
      `The band from the 60 eV filter edge to the cutoff supports a Fourier-limited pulse of ${c.output("fourierLimit")}.`,
    ];
  },
  check(c) {
    const lum = (c.inputs.wavelength as number) / 1000;
    const Up = 9.33e-14 * (c.inputs.intensity as number) * lum * lum;
    const Ip = 21.5645;
    return {
      text:
        `U_p ≈ 9.33 × 10⁻¹⁴ × intensity[W/cm²] × λ²[µm] eV = ${c.value(Up, "eV")}, and neon's 21.56 eV + 3.17 × U_p = ` +
        `${c.value(Ip + 3.17 * Up, "eV")}.`,
      pass: Math.abs(Up / c.out("ponderomotive") - 1) < 2e-3 && Math.abs((Ip + 3.17 * Up) / c.out("cutoff") - 1) < 2e-3,
    };
  },
});
