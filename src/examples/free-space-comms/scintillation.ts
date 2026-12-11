import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/scintillation",
  title: "Scintillation on a 2 km link and what a 10 cm aperture saves",
  scenario:
    "A 1550 nm optical link spans 2 km near the ground on a moderate turbulence day, Cn² = 10⁻¹⁴ m^(−2/3). The receiver " +
    "has a 10 cm aperture. How strongly does the received power flicker?",
  inputs: { wavelength: 1550, distance: 2, cz: 1e-14, apertureDiameter: 0.1 },
  results: ["rytovVariance", "scintillationPoint", "scintillationAperture", "friedParameter"],
  steps(c) {
    return [
      `The Rytov variance σ_R² = 1.23 Cn² k^(7/6) L^(11/6) is ${c.output("rytovVariance")}: weak to moderate turbulence.`,
      `A point receiver would see a scintillation index of ${c.output("scintillationPoint")}.`,
      `The 10 cm aperture is much larger than the ${c.output("fresnelZone")} Fresnel zone, so it averages many ` +
        `speckles: the index falls to ${c.output("scintillationAperture")}, a factor of ${c.output("apertureFactor")}.`,
      `The Fried parameter is ${c.output("friedParameter")}, smaller than the aperture, so the focused spot also ` +
        "breaks up; the detector should be large enough to catch it.",
    ];
  },
  check(c) {
    const k = (2 * Math.PI) / ((c.inputs.wavelength as number) * 1e-9);
    const L = (c.inputs.distance as number) * 1e3;
    const cn2 = c.inputs.cz as number;
    const rytov = 1.23 * cn2 * k ** (7 / 6) * L ** (11 / 6);
    const r0 = (0.423 * k * k * cn2 * L) ** (-3 / 5) * 100;
    return {
      text:
        `With k = 2π/λ = ${c.value(k, "m⁻¹")}: 1.23 × 10⁻¹⁴ × k^(7/6) × (2000 m)^(11/6) = ${c.value(rytov, "", 3)}, and ` +
        `(0.423 k² Cn² L)^(−3/5) = ${c.value(r0, "cm")}.`,
      pass: Math.abs(rytov / c.out("rytovVariance") - 1) < 1e-6 && Math.abs(r0 / c.out("friedParameter") - 1) < 1e-6,
    };
  },
});
