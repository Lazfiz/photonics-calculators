import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/two-dimensional",
  title: "Reading the coupling of two pigments",
  scenario:
    "Two pigments sit close together in a protein at 77 K. Alone they would absorb 300 cm⁻¹ apart, and a coupling of −120 cm⁻¹ links them. " +
    "Where do the peaks of a 2D spectrum appear, and what do they look like after 300 fs?",
  inputs: { siteDifference: 300, coupling: -120, dipoleAngle: 40, waitingTime: 300, relaxation: 300, temperature: 77 },
  results: ["energyLow", "energyHigh", "splitting", "strengthLow"],
  steps(c) {
    return [
      `The coupling pushes the two levels apart, from 300 to ${c.output("splitting")}. The peaks lie at ${c.output("energyLow", 5)} and ${c.output("energyHigh", 5)}.`,
      `It also shifts strength between them. The lower level absorbs ${c.value(c.out("strengthLow") / c.out("strengthHigh"), "times", 2)} as strongly as the upper one, a sign that both pigments take part in it.`,
      `After 300 fs ${c.value(100 * c.out("transferUpToDown"), "%")} of the energy has moved from the upper to the lower level. It shows as a growing cross peak off the diagonal.`,
      `A dephasing time of 200 fs makes each line at least ${c.output("homogeneousFwhm")} wide. The splitting is much larger, so the peaks stay apart.`,
    ];
  },
  check(c) {
    const lo = c.out("energyLow"), hi = c.out("energyHigh"), a = 12650, b = 12350;
    return {
      text:
        `The levels must keep the sum and the product of the matrix: ${c.value((lo + hi) / 2, "cm⁻¹", 5)} on average, and (12 650 − E)(12 350 − E) = 120² for both. The lower one gives ${c.value((a - lo) * (b - lo), "")} and the upper one ${c.value((a - hi) * (b - hi), "")}. ` +
        `The two strengths add up to ${c.value(c.out("strengthLow") + c.out("strengthHigh"), "")}, the sum of two single pigments.`,
      pass: Math.abs((a - lo) * (b - lo) - 14400) < 1 && Math.abs((a - hi) * (b - hi) - 14400) < 1 && Math.abs(c.out("strengthLow") + c.out("strengthHigh") - 2) < 1e-9 && Math.abs(c.out("transferUpToDown") - (1 - Math.exp(-1))) < 0.01,
    };
  },
});
