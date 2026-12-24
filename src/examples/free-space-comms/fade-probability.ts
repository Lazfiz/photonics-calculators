import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/fade-probability",
  title: "How often a 1 km link fades by 6 dB",
  scenario:
    "Rodenburg et al. (2014) describe a 1 km path at 785 nm with Cn² = 1.8 × 10⁻¹⁴ m⁻²ᐟ³. " +
    "A point receiver with a 6 dB margin stands at its end. How often is the margin used up, and does a second receiver help?",
  inputs: { wavelength: 785, cn2: 1.8e-14, distance: 1, fadeThreshold: 6, numChannels: 2 },
  results: ["fadeProbabilityGammaGamma", "fadeProbabilityLognormal", "fadeProbabilityDiversity", "rytovVariance"],
  steps(c) {
    const p = c.out("fadeProbabilityGammaGamma");
    return [
      `The Rytov variance is ${c.output("rytovVariance")}. That is moderate turbulence, close to where the weak-turbulence theory ends.`,
      `The gamma-gamma model puts the signal below the margin for ${c.value(100 * p, "%")} of the time, about ${c.value(60 * p, "minutes", 2)} in every hour.`,
      `The log-normal model gives ${c.value(100 * c.out("fadeProbabilityLognormal"), "%")}. It underrates deep fades here, so it should not set the margin.`,
      `A second receiver that fades on its own lowers the share to ${c.value(100 * c.out("fadeProbabilityDiversity"), "%")}. A wide lens, which averages over the bright and dark patches, is often the cheaper way.`,
    ];
  },
  check(c) {
    const a = c.out("alpha"), b = c.out("beta");
    const index = 1 / a + 1 / b + 1 / (a * b);
    return {
      text:
        `The paper prints a log-amplitude variance of 0.197. Four times that is the Rytov variance, ${c.value(4 * 0.197, "")}. ` +
        `The two parameters of the gamma-gamma model must also return the scintillation index: 1/α + 1/β + 1/(αβ) = ${c.value(index, "")}, against ${c.output("scintillationIndex")}.`,
      pass: Math.abs((4 * 0.197) / c.out("rytovVariance") - 1) < 0.01 && Math.abs(index / c.out("scintillationIndex") - 1) < 1e-3,
    };
  },
});
