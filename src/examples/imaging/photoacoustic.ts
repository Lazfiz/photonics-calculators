import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/photoacoustic",
  title: "Light and sound from a target 10 mm deep",
  scenario:
    "A tissue-like phantom scatters with μ_s′ = 10 cm⁻¹ and absorbs with 0.4 cm⁻¹, a pair listed in Appl. Opt. 36, 136 (1997). " +
    "A target with an absorption of 4 cm⁻¹ sits 10 mm deep. Pulses at 800 nm bring 15 mJ/cm² to the surface, and a 5 MHz detector with 80 % bandwidth listens.",
  inputs: { laserWavelength: 800, fluence: 15, absorptionCoeff: 4, backgroundAbsorption: 0.4, reducedScattering: 10, targetDepth: 10, bandwidthPct: 80 },
  results: ["muEff", "fluenceAtTarget", "p0Target", "axialResolution"],
  steps(c) {
    return [
      `Scattering and absorption together damp the light with μ_eff = √(3μ_a(μ_a + μ_s′)) = ${c.output("muEff")}, a depth of ${c.output("penetrationDepth")} per factor e.`,
      `Of the 15 mJ/cm² at the surface, ${c.output("fluenceAtTarget")} reaches the target.`,
      `The absorbed heat raises the pressure there by p₀ = Γμ_aF = ${c.output("p0Target")}. On the way out the sound loses another ${c.output("acousticLoss")}.`,
      `The detector bandwidth sets the axial resolution: ${c.output("axialResolution")}. A higher frequency would sharpen it and lose more signal on the way.`,
    ];
  },
  check(c) {
    const paper = Math.sqrt(3 * 0.4 * (0.35 * 0.4 + 10));
    const fluence = 15 * Math.exp(-c.out("muEff"));
    const p0 = 0.2 * 4 * fluence * 1e-3 * 1e3;
    return {
      text:
        `The paper prints 3.488 cm⁻¹ for this pair. It weights μ_a by 0.35 in the sum, and √(3 · 0.4 · 10.14) gives the same ${c.value(paper, "", 4)}; the page adds all of it and is 1.3 % higher. ` +
        `By hand, 15 mJ/cm² × e^(−μ_eff · 1 cm) = ${c.value(fluence, "mJ/cm²")}, and 0.2 × 4 cm⁻¹ of that is ${c.value(p0, "kPa")}.`,
      pass: Math.abs(paper - 3.488) < 0.001 && Math.abs(c.out("muEff") / 3.488 - 1.013) < 0.001 && Math.abs(p0 / c.out("p0Target") - 1) < 1e-6,
    };
  },
});
