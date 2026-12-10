import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/cavity-mode-spacing",
  title: "Modes of a 30 cm HeNe resonator",
  scenario:
    "A HeNe laser at 632.8 nm has a flat output coupler and a 1 m radius high reflector, 300 mm apart. Before checking " +
    "the beat notes on a fast photodiode, the user wants the mode spacings and the size of the fundamental mode.",
  inputs: { cavityLength: 300, R1: 0, R2: 1000, wavelength: 632.8, n: 1 },
  results: ["g1g2", "fsr", "transverseSpacing", "waist", "spot2"],
  steps(c) {
    return [
      `With g = 1 − L/R, the flat mirror has g₁ = ${c.output("g1")} and the curved one g₂ = ${c.output("g2")}. Their product ` +
        `${c.output("g1g2")} lies between 0 and 1, so the resonator is stable.`,
      `Longitudinal modes are one round trip apart: FSR = c / (2L) = ${c.output("fsr")}.`,
      `Each transverse order adds the Gouy phase θ = arccos(√(g₁g₂)) = ${c.output("gouyPhase")}, which shifts it by ` +
        `FSR·θ/π = ${c.output("transverseSpacing")}.`,
      `The TEM₀₀ waist sits on the flat mirror with w₀ = ${c.output("waist")} and grows to ${c.output("spot2")} on the ` +
        "curved one.",
    ];
  },
  check(c) {
    const theta = (Math.acos(Math.sqrt(c.out("g1g2"))) * 180) / Math.PI;
    const r2 = c.inputs.R2 as number;
    const l = c.inputs.cavityLength as number;
    const lambda = (c.inputs.wavelength as number) * 1e-6; // mm
    const w0 = Math.sqrt((lambda / Math.PI) * Math.sqrt(l * (r2 - l))) * 1e3; // µm
    return {
      text:
        `arccos(√${c.output("g1g2")}) = ${c.value(theta, "°")} agrees with the Gouy phase. For a flat–curved resonator the waist is ` +
        `w₀² = (λ/π)√(L(R − L)), giving ${c.value(w0, "µm")}.`,
      pass: Math.abs(theta / c.out("gouyPhase") - 1) < 1e-9 && Math.abs(w0 / c.out("waist") - 1) < 1e-6,
    };
  },
});
