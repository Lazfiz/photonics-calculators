import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/resolution",
  title: "Resolution of a 1.2 NA water objective at 488 nm",
  scenario:
    "Live cells are imaged in medium through a 60×, 1.2 NA water-immersion objective with 488 nm light. Which " +
    "structures can it separate, laterally and along the axis?",
  inputs: { na: 1.2, wavelength: 488, mediumIdx: 1 },
  results: ["abbe", "rayleigh", "fwhm", "axial"],
  steps(c) {
    return [
      `Abbe's limit, the finest grating the objective passes, is λ/(2NA) = ${c.output("abbe")}.`,
      `Two point sources are resolved by Rayleigh's criterion at 0.61λ/NA = ${c.output("rayleigh")}; a single point ` +
        `images with an FWHM of ${c.output("fwhm")}.`,
      `Along the axis, in water (n = ${c.output("n")}), the FWHM is ${c.output("axial")}: almost three times worse than ` +
        "laterally.",
    ];
  },
  check(c) {
    const l = c.inputs.wavelength as number;
    const na = c.inputs.na as number;
    const n = c.out("n");
    const axial = (0.8859 * l) / (n - Math.sqrt(n * n - na * na));
    return {
      text:
        `488 nm/(2 × 1.2) = ${c.value(l / (2 * na), "nm")}, 0.61 × 488 nm/1.2 = ${c.value((0.61 * l) / na, "nm")} and ` +
        `0.8859 × 488 nm/(1.33 − √(1.33² − 1.2²)) = ${c.value(axial, "nm")}, with 0.8859 the exact sinc² factor behind the usual 0.886.`,
      pass: Math.abs(l / (2 * na) / c.out("abbe") - 1) < 1e-9 && Math.abs((0.61 * l) / na / c.out("rayleigh") - 1) < 1e-9 &&
        Math.abs(axial / c.out("axial") - 1) < 1e-4,
    };
  },
});
