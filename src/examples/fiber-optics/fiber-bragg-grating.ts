import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-bragg-grating",
  title: "An 8 mm FBG strain sensor at 1550 nm",
  scenario:
    "A strain-sensing array uses uniform fibre Bragg gratings written in SMF at 1550 nm (n_eff = 1.447), each 8 mm long " +
    "with an index modulation of 1.5 × 10⁻⁴. The interrogator needs a strong, narrow reflection peak.",
  inputs: { braggWavelength: 1550, effectiveIndex: 1.447, gratingLength: 8, indexModulation: 0.00015, gratingType: "uniform" },
  results: ["period", "peak", "fwhm", "zeroWidth"],
  steps(c) {
    return [
      `Reflections from each period add in phase when Λ = λ_B / (2 n_eff) = ${c.output("period")}; the grating holds ` +
        `${c.output("numPeriods", 4)} periods.`,
      `The coupling coefficient is κ = π δn / λ_B, and over the length κL = ${c.output("kappaL")}.`,
      `A uniform grating reflects tanh²(κL) = ${c.output("peak")} at the Bragg wavelength. The peak is ` +
        `${c.output("fwhm")} wide at half maximum, and ${c.output("zeroWidth")} between the first zeros.`,
    ];
  },
  check(c) {
    const kL = c.out("kappaL");
    const lambda = (c.inputs.braggWavelength as number) * 1e-9;
    const n = c.inputs.effectiveIndex as number;
    const length = (c.inputs.gratingLength as number) * 1e-3;
    const peak = 100 * Math.tanh(kL) ** 2;
    const zeros = ((lambda * lambda) / (Math.PI * n * length)) * Math.sqrt(kL * kL + Math.PI * Math.PI) * 1e9;
    return {
      text:
        `From κL alone: tanh²(${c.output("kappaL")}) = ${c.value(peak, "%")}, and the zeros lie λ²√((κL)² + π²) / (π n_eff L) ` +
        `= ${c.value(zeros, "nm")} apart, the page's coupled-mode results.`,
      pass: Math.abs(peak / c.out("peak") - 1) < 1e-9 && Math.abs(zeros / c.out("zeroWidth") - 1) < 1e-4,
    };
  },
});
