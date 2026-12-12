import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/circular-dichroism",
  title: "From a CD reading to Δε and molar ellipticity",
  scenario:
    "A 0.05 mM solution of a chiral compound in a 1 mm cell absorbs left-circular light slightly more than " +
    "right-circular: A_L = 0.8003 and A_R = 0.8000. What does the spectrometer read in millidegrees, and what are " +
    "Δε and the molar ellipticity?",
  inputs: { AL: 0.8003, AR: 0.8, concentration: 0.05, pathLength: 1, residues: 0 },
  results: ["dA", "theta", "deltaEps", "molarEllipticity"],
  steps(c) {
    return [
      `The difference ΔA = ${c.output("dA")} is less than 0.04 % of the absorbance, which is why CD instruments ` +
        "modulate the polarization and use lock-in detection.",
      `Spectrometers report ellipticity, θ = (ln 10/4) ΔA in radians, here ${c.output("theta")}. For a ΔA this ` +
        "small the exact and linear forms agree.",
      `Dividing by concentration and path length gives Δε = ${c.output("deltaEps")}, and ` +
        `[θ] = 3298 Δε = ${c.output("molarEllipticity")}. At A = 0.8 the signal-to-noise is ${c.output("snr")} of ` +
        "the best possible, which is reached near A = 0.87.",
    ];
  },
  check(c) {
    const dA = (c.inputs.AL as number) - (c.inputs.AR as number);
    const theta = ((Math.LN10 / 4) * dA * 180) / Math.PI * 1000;
    const dEps = dA / ((c.inputs.concentration as number) * 1e-3 * (c.inputs.pathLength as number) * 0.1);
    return {
      text:
        `(ln 10/4) × 0.0003 rad = ${c.value(theta, "mdeg", 4)}; 0.0003/(5 × 10⁻⁵ M × 0.1 cm) = ` +
        `${c.value(dEps, "M⁻¹cm⁻¹", 4)}.`,
      pass: Math.abs(theta / c.out("thetaLinear") - 1) < 1e-9 && Math.abs(dEps / c.out("deltaEps") - 1) < 1e-9,
    };
  },
});
