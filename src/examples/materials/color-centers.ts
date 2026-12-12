import { h, c as C, eV } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/color-centers",
  title: "Green pump absorption in a 1 ppm NV diamond plate",
  scenario:
    "A 0.5 mm diamond plate for magnetometry holds 1 ppm of NV⁻ centres, about 1.76 × 10²³ per m³, and is pumped " +
    "at 532 nm. How much of the pump do the centres absorb, and where does their fluorescence come out?",
  inputs: { center: "nv", absPeak: 0, emPeak: 0, sigmaA: 0, concentration: 1.76e23, thickness: 0.5 },
  results: ["alpha", "transmitted", "stokesShift", "zeroPhononLine"],
  steps(c) {
    return [
      `With a cross-section of 3.1 × 10⁻¹⁷ cm² at 532 nm, the absorption coefficient is α = σN = ${c.output("alpha")}.`,
      `Over 0.5 mm that is an optical density of ${c.output("opticalDensity")}, so ${c.output("transmitted")} of the ` +
        "pump passes straight through. Longer paths, such as side pumping or a total-internal-reflection geometry, " +
        "absorb more of it.",
      `The absorption band peaks at 2.18 eV and the emission at 1.76 eV, a Stokes shift of ${c.output("stokesShift")}. ` +
        `Both bands are vibronic sidebands of the zero-phonon line at ${c.output("zeroPhononLine")}.`,
    ];
  },
  check(c) {
    const alpha = 3.1e-21 * (c.inputs.concentration as number);
    const T = Math.exp(-alpha * (c.inputs.thickness as number) * 1e-3) * 100;
    const zpl = ((h * C) / (1.945 * eV)) * 1e9;
    return {
      text:
        `3.1 × 10⁻²¹ m² × 1.76 × 10²³ m⁻³ = ${c.value(alpha / 100, "cm⁻¹", 4)}; e^(−αd) = ${c.value(T, "%", 4)}; ` +
        `hc/1.945 eV = ${c.value(zpl, "nm", 5)}.`,
      pass:
        Math.abs(alpha / 100 / c.out("alpha") - 1) < 1e-9 &&
        Math.abs(T / c.out("transmitted") - 1) < 1e-9 &&
        Math.abs(zpl / c.out("zeroPhononLine") - 1) < 1e-6,
    };
  },
});
