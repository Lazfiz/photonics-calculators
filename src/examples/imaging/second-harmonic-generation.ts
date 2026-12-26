import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/second-harmonic-generation",
  title: "Collagen without staining",
  scenario:
    "A 5 µm thin tissue section is scanned with 20 mW at 880 nm in 100 fs pulses, with an objective of NA 0.4. Collagen fibres double the frequency of the light. " +
    "Where does the signal lie, and on which side of the sample should the detector be?",
  inputs: { wavelength: 880, na: 0.4, avgPower: 20, crystalLength: 5 },
  results: ["shgWavelength", "lateral", "axial", "forwardCoherenceLength", "backwardCoherenceLength", "shPower"],
  steps(c) {
    return [
      `Two photons join into one at ${c.output("shgWavelength")}. A narrow filter there separates it from the laser and from most of the tissue's own fluorescence.`,
      `The signal comes from a spot of ${c.output("lateral")} by ${c.output("axial")}. The depth of the focus is larger than the section, so the section is imaged as a whole.`,
      `Forwards the waves stay in step over ${c.output("forwardCoherenceLength")}, longer than the section is thick. Backwards it is only ${c.output("backwardCoherenceLength")}. The detector belongs behind the sample.`,
      `For a uniform layer with 1 pm/V the signal would be ${c.output("shPower")}. Real collagen fills only part of the focus and gives less.`,
    ];
  },
  check(c) {
    const forward = 0.88 / (4 * 0.01), backward = 880 / (4 * (2 * 1.33 + 0.01));
    const I = (2 * 0.9394 * 0.25e-9) / (100e-15 * Math.PI * (c.out("w0") * 1e-4) ** 2);
    return {
      text:
        `The coherence lengths are λ/(4Δn) = ${c.value(forward, "µm")} forwards and λ/(4(2n + Δn)) = ${c.value(backward, "nm")} backwards. ` +
        `A pulse of 0.25 nJ on a spot of radius ${c.output("w0")} reaches ${c.value(I / 1e12, "TW/cm²")}.`,
      pass:
        Math.abs(forward / c.out("forwardCoherenceLength") - 1) < 1e-6 && Math.abs(backward / c.out("backwardCoherenceLength") - 1) < 1e-6 &&
        Math.abs(I / 1e12 / c.out("peakIntensity") - 1) < 1e-3,
    };
  },
});
