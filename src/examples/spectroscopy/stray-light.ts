import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/stray-light",
  title: "Why a strong absorber reads too low",
  scenario:
    "A spectrophotometer measures a sample of absorbance 2.5 at 300 nm, in the second order of its grating. Its stray light is 0.05 % of the full beam. Filters limit the light to 220 to 550 nm. " +
    "Can the reading be trusted to 0.01?",
  inputs: { strayLightRatio: 5e-4, absorbance: 2.5, order: 2, centralWavelength: 300, lambdaMin: 220, lambdaMax: 550 },
  results: ["measuredAbsorbance", "absorbanceError", "maxAbsorbance", "maxStrayRatio"],
  steps(c) {
    return [
      `The sample passes ${c.value(100 * 10 ** -2.5, "%")} of the light. The stray light adds 0.05 % that the sample does not weaken.`,
      `The instrument therefore reads ${c.output("measuredAbsorbance", 4)}, an error of ${c.output("absorbanceError")}. That is six times the wanted 0.01.`,
      `For an error of 0.01 the stray light would have to fall to ${c.output("maxStrayRatio")}. Thinning the sample tenfold is far easier.`,
      `However dark the sample, this instrument never shows more than ${c.output("maxAbsorbance")}. The filters do their job: light of 600 nm and 200 nm, which leaves the grating at the same angle, stays outside.`,
    ];
  },
  check(c) {
    const s = 5e-4, read = (A: number) => -Math.log10((10 ** -A + s) / (1 + s));
    return {
      text:
        `By hand, −log₁₀((10^−2.5 + 0.0005)/1.0005) = ${c.value(read(2.5), "", 4)}. After thinning to an absorbance of 0.25 the same instrument would read ${c.value(read(0.25), "", 4)}, ` +
        `an error of only ${c.value(read(0.25) - 0.25, "", 1)}.`,
      pass: Math.abs(read(2.5) - c.out("measuredAbsorbance")) < 1e-3 && Math.abs(read(0.25) - 0.25) < 0.01 && Math.abs(c.out("absorbanceError")) > 0.05 && Math.abs(c.out("absorbanceError")) < 0.07,
    };
  },
});
