import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/fluorescence-quantum-yield",
  title: "Quantum yield of a new dye against quinine sulfate",
  scenario:
    "A new blue dye in ethanol is compared with quinine sulfate in dilute sulfuric acid, a standard with a quantum yield of 0.546. Both are " +
    "excited at the same wavelength, at absorbances of 0.04 and 0.05. The corrected emission areas are 52 000 and 64 000.",
  inputs: { sampleInt: 52000, refInt: 64000, sampleAbs: 0.04, refAbs: 0.05, refQY: 0.546, refrIdxSample: 1.361, refrIdxRef: 1.346 },
  results: ["quantumYield", "quantumYieldLinear", "indexFactor"],
  steps(c) {
    return [
      `The dye absorbs ${c.value(100 * c.out("absorptanceSample"), "%")} of the light, the standard ${c.value(100 * c.out("absorptanceReference"), "%")}.`,
      `Ethanol has the higher index, so less of the light leaves towards the detector. The factor (n_s/n_ref)² = ${c.output("indexFactor", 4)} corrects for it.`,
      `Emission per absorbed photon, relative to the standard, gives a quantum yield of ${c.output("quantumYield")}.`,
      `Taking the ratio of absorbances in place of absorbed light would give ${c.output("quantumYieldLinear")}. The gap is small because both solutions are thin; ` +
        "above an absorbance of 0.1 it grows, and the solution begins to absorb its own light.",
    ];
  },
  check(c) {
    // Counted per million excitation photons.
    const absorbed = 1e6 * (1 - 10 ** -0.04), absorbedRef = 1e6 * (1 - 10 ** -0.05);
    const emittedRef = 0.546 * absorbedRef;
    const emitted = emittedRef * (52000 / 64000) * (1.361 / 1.346) ** 2;
    return {
      text:
        `Counted in photons: of a million, the standard absorbs ${c.value(absorbedRef, "")} and emits ${c.value(emittedRef, "")}. The dye then emits ` +
        `${c.value(emitted, "")} for ${c.value(absorbed, "")} absorbed, a yield of ${c.value(emitted / absorbed, "")}.`,
      pass: Math.abs(emitted / absorbed / c.out("quantumYield") - 1) < 1e-9 && c.out("quantumYield") < 1,
    };
  },
});
