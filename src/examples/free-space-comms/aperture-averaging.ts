import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/aperture-averaging",
  title: "How much a 10 cm receiver averages out scintillation over 2 km",
  scenario:
    "A 1550 nm optical link runs 2 km across a city on a hazy afternoon, with Cn² = 10⁻¹⁴ m^(−2/3). The receiver " +
    "is a 10 cm lens. How much does its aperture reduce the scintillation that a point detector would see?",
  inputs: { wavelength: 1550, rxDiameter: 10, cn2: 1e-14, distance: 2, aperture: "hard" },
  results: ["rytovVariance", "apertureParameter", "factorHardPlane", "reductionDb"],
  steps(c) {
    return [
      `The Rytov variance σ_R² = 1.23 Cn² k^(7/6) L^(11/6) = ${c.output("rytovVariance")} is below 1, so the ` +
        "turbulence is still weak.",
      `The intensity speckles are about one Fresnel zone, √(L/k) = ${c.output("fresnelZone")}, across. A 10 cm ` +
        `lens covers many of them: d² = kD²/4L = ${c.output("apertureParameter")}.`,
      `Averaging over them leaves a fraction A = ${c.output("factorHardPlane")} of the point-detector scintillation, ` +
        `a reduction of ${c.output("reductionDb")}. The scintillation index at the lens is ` +
        `${c.output("weakScintillationIndex")}.`,
    ];
  },
  check(c) {
    const k = (2 * Math.PI) / ((c.inputs.wavelength as number) * 1e-9);
    const L = (c.inputs.distance as number) * 1e3;
    const D = (c.inputs.rxDiameter as number) * 1e-2;
    const sigma = 1.23 * (c.inputs.cn2 as number) * k ** (7 / 6) * L ** (11 / 6);
    const d2 = (k * D * D) / (4 * L);
    return {
      text:
        `With k = 2π/1550 nm: 1.23 × 10⁻¹⁴ × k^(7/6) × (2000 m)^(11/6) = ${c.value(sigma, "", 4)}, and ` +
        `k(0.1 m)²/(4 × 2000 m) = ${c.value(d2, "", 4)}; 10 log₁₀(1/A) = ${c.value(10 * Math.log10(1 / c.out("factorHardPlane")), "dB", 4)}.`,
      pass:
        Math.abs(sigma / c.out("rytovVariance") - 1) < 1e-9 &&
        Math.abs(d2 / c.out("apertureParameter") - 1) < 1e-9 &&
        Math.abs(10 * Math.log10(1 / c.out("factorHardPlane")) - c.out("reductionDb")) < 1e-9,
    };
  },
});
