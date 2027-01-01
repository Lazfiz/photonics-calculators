import { stokesWavelength } from "../../physics/spectroscopy/raman";
import { poleAndEquator, sersEnhancement, silverSphereField, silverSphereResonance } from "../../physics/spectroscopy/sers";
import { defineSchema } from "../types";

const LE_RU = "Le Ru E. C., Etchegoin P. G. (2006). Rigorous justification of the |E|⁴ enhancement factor in Surface Enhanced Raman " +
  "Spectroscopy. Chem. Phys. Lett. 423, 63–66, doi:10.1016/j.cplett.2006.03.042 (EF ≈ |E(λ_L)/E₀|² |E(λ_R)/E₀|²); field around the sphere: Mie theory, " +
  "Bohren C. F., Huffman D. R. (1983), Absorption and Scattering of Light by Small Particles, Wiley, ch. 4, doi:10.1002/9783527618156; " +
  "surface damping γ + v_F/a: Raza S. et al. (2015), J. Phys.: Condens. Matter 27, 183204, arXiv:1412.0942, eq. (33) and Table I; " +
  "silver permittivity: Yang H. U., " +
  "D'Archangel J., Sundheimer M. L., Tucker E., Boreman G. D., Raschke M. B. (2015), Optical dielectric function of silver, " +
  "Phys. Rev. B 91, 235137, doi:10.1103/PhysRevB.91.235137.";

export default defineSchema({
  href: "/spectroscopy/surface-enhanced-raman",
  inputs: [
    { key: "laserWavelength", label: "Laser wavelength λ_L", unit: "nm", toSI: 1e-9, siUnit: "m", default: 405, min: 300, max: 1500 },
    { key: "ramanShift", label: "Raman shift", unit: "cm⁻¹", toSI: 100, siUnit: "1/m", default: 1000, min: 0, max: 4000 },
    { key: "radius", label: "Silver sphere radius a", unit: "nm", toSI: 1e-9, siUnit: "m", default: 10, min: 2, max: 100 },
    { key: "distance", label: "Molecule distance from the surface d", unit: "nm", toSI: 1e-9, siUnit: "m", default: 0, min: 0, max: 50 },
    { key: "mediumIndex", label: "Surrounding medium index n_m", unit: "", toSI: 1, siUnit: "", default: 1.33, min: 1, max: 2 },
  ],
  outputs: [
    { key: "efMax", label: "SERS EF, maximum on the sphere", unit: "", toSI: 1, siUnit: "" },
    { key: "efAverage", label: "SERS EF, surface average", unit: "", toSI: 1, siUnit: "" },
    { key: "fieldPole", label: "Local intensity |E/E₀|² at λ_L, pole", unit: "", toSI: 1, siUnit: "" },
    { key: "fieldEquator", label: "Local intensity |E/E₀|² at λ_L, equator", unit: "", toSI: 1, siUnit: "" },
    { key: "ramanWavelength", label: "Raman (Stokes) wavelength λ_R", unit: "nm", toSI: 1e-9, siUnit: "m" },
    { key: "resonance", label: "Dipole resonance", unit: "nm", toSI: 1e-9, siUnit: "m" },
  ],
  compute({ laserWavelength, ramanShift, radius, distance, mediumIndex }) {
    const epsM = mediumIndex * mediumIndex;
    const lambdaR = stokesWavelength(laserWavelength, ramanShift);
    const laser = silverSphereField(laserWavelength, epsM, radius, distance);
    const field = poleAndEquator(laser);
    const ef = sersEnhancement(laser, silverSphereField(lambdaR, epsM, radius, distance));
    return {
      values: {
        efMax: ef.max,
        efAverage: ef.average,
        fieldPole: field.pole,
        fieldEquator: field.equator,
        ramanWavelength: lambdaR,
        resonance: silverSphereResonance(epsM, radius),
      },
      warnings: [],
    };
  },
  checks: [
    {
      // Stokes wavelength: 1/λ_R = 1/λ_L − ν̃ = 1/405 nm − 1000 cm⁻¹ = 2469135.80 m⁻¹ − 100000 m⁻¹ = 2369135.80 m⁻¹,
      // so λ_R = 422.094841 nm.
      source: LE_RU,
      basis: "computed",
      inputs: { laserWavelength: 405, ramanShift: 1000 },
      expect: { ramanWavelength: 422.0948410630537 },
      tolerance: 1e-8,
    },
    {
      // Defaults (405 nm, 1000 cm⁻¹, a = 10 nm, d = 0, n_m = 1.33): silver in the sphere has ε(405 nm) = −4.595638 + 0.494678i
      // and ε(422.09 nm) = −5.422240 + 0.537530i (table of Yang et al. plus v_F/a). A separate Mie sum with the Bessel
      // functions of SciPy gives 196.219063 and 29.239922 at 405 nm, EF 17041.3921 at the pole and 4127.90135 on average.
      source: LE_RU,
      basis: "computed",
      inputs: {},
      expect: { efMax: 17041.392139216092, efAverage: 4127.901354275102, fieldPole: 196.21906343562264, fieldEquator: 29.23992247887611 },
      tolerance: 1e-6,
    },
  ],
});
