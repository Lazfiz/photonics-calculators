import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/intensified-ccd",
  title: "A 10 ns look into a glowing plasma",
  scenario:
    "A line from a laser plasma brings 40 photons per pixel within 10 ns. The plasma itself glows with 100 photons per pixel and microsecond, long after the line is gone. " +
    "Does an intensified camera pay off, although its photocathode catches only 25 %?",
  inputs: { signalPhotons: 40, qe: 0.25, mcpGain: 500, backgroundRate: 1e8, gate: 10 },
  results: ["photoelectrons", "backgroundElectrons", "snr", "bareSnr"],
  steps(c) {
    return [
      `The photocathode frees ${c.output("photoelectrons")} per pixel from the line. In the 10 ns gate the glow adds only ${c.output("backgroundElectrons")}.`,
      `Each photoelectron ends as ${c.output("ccdElectronsPerPhotoelectron")} on the CCD, so the read noise of 5 e⁻ no longer counts.`,
      `The gain is random and raises the noise power by ${c.output("noiseFactor")}. The signal-to-noise ratio is ${c.output("snr")}.`,
      `A bare CCD would reach ${c.output("bareSnr")} on the line alone. It cannot close within 10 ns, though: in 1 ms it would collect ${c.value(1e8 * 1e-3 * 0.5, "e⁻", 1)} of glow and drown the line. The short gate is the reason to use the intensifier.`,
    ];
  },
  check(c) {
    const N = 10, B = 0.25, F = 1.6 ** 2;
    // A Gaussian flash read through its own shape collects glow from half of its noise area.
    const area = c.out("noisePixels") / 2, byHand = N / Math.sqrt(F * (N + area * B));
    return {
      text:
        `Each photoelectron lights up a spot of several pixels, so glow from about ${c.value(area, "pixels", 1)} leaks into the reading. 10/√(2.56 × (10 + ${c.value(area, "", 2)} × 0.25)) = ${c.value(byHand, "")}. A perfect counter behind the same photocathode could reach √10 = ${c.value(Math.sqrt(N), "")} at most.`,
      pass: Math.abs(byHand / c.out("snr") - 1) < 2e-3 && c.out("snr") < Math.sqrt(N),
    };
  },
});
