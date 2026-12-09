import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/blackbody",
  title: "How much of a halogen lamp's output is visible",
  scenario:
    "A tungsten-halogen lamp runs at a filament temperature of about 3000 K. Treating the filament as a blackbody, how " +
    "much of what it radiates falls between 380 and 780 nm?",
  inputs: { temperature: 3000, bandFromNm: 380, bandToNm: 780 },
  results: ["peakWavelength", "bandFraction", "exitance"],
  steps(c) {
    return [
      `Wien's law puts the spectral peak at λ_max = b / T = 2.898 mm·K / ${c.input("temperature")} = ` +
        `${c.output("peakWavelength")}, in the near infrared.`,
      `The filament radiates M = σT⁴ = ${c.output("exitance")} from each square metre of its surface.`,
      `Integrating Planck's law from ${c.input("bandFromNm")} to ${c.input("bandToNm")} gives ` +
        `${c.output("bandFraction")} of that in the visible band.`,
    ];
  },
  check(c) {
    return {
      text:
        `The peak at ${c.output("peakWavelength")} lies beyond 780 nm, so the visible band only covers the short-` +
        `wavelength side of the curve: it must hold well under half the output, and ${c.output("bandFraction")} does. ` +
        "Real filaments are greyer than this ideal, but the conclusion holds: most of a halogen lamp's output is heat.",
      pass: c.out("peakWavelength") > (c.inputs.bandToNm as number) && c.out("bandFraction") < 50,
    };
  },
});
