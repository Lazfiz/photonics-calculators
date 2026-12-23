import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/fluorescence-lifetime",
  title: "How efficiently a platinum complex fluoresces",
  scenario:
    "The complex Pt(pop-BF₂) in acetonitrile fluoresces with a lifetime of 1.6 ns. Its radiative rate is 1.7 × 10⁸ s⁻¹, a radiative " +
    "lifetime of 5.88 ns (Durrell et al., J. Am. Chem. Soc. 134, 14201, 2012). What fraction of the excited molecules emits?",
  inputs: { model: "single", tau: 1.6, tauRad: 5.88 },
  results: ["quantumYield", "decayRate"],
  steps(c) {
    const kr = 1e9 / (c.inputs.tauRad as number);
    return [
      `The excited state empties at 1/τ = ${c.output("decayRate")}.`,
      `Light accounts for ${c.value(kr, "s⁻¹")} of that, so the quantum yield is τ/τ_rad = ${c.output("quantumYield")}.`,
      `The remaining ${c.value(c.out("decayRate") - kr, "s⁻¹")} is lost without fluorescence. In this complex most of it crosses to the ` +
        "triplet state, which phosphoresces later.",
    ];
  },
  check(c) {
    return {
      text:
        `The same paper quotes a fluorescence quantum yield of 0.27. The two lifetimes give ` +
        `${c.output("quantumYield")}.`,
      pass: Math.abs(c.out("quantumYield") - 0.27) < 0.005,
    };
  },
});
