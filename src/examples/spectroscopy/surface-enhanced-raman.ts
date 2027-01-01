import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/surface-enhanced-raman",
  title: "What one silver sphere does for a Raman signal",
  scenario:
    "Molecules sit on silver spheres of 40 nm diameter in water. The Raman microscope has a 532 nm laser. " +
    "How much stronger does the signal get, and would another laser do better?",
  inputs: { laserWavelength: 532, ramanShift: 1000, radius: 20, distance: 0 },
  results: ["efMax", "efAverage", "ramanWavelength", "resonance"],
  steps(c) {
    return [
      `At the two poles of the sphere the light is ${c.output("fieldPole")} times as intense as in the beam. At its equator it is weaker than in the beam, ${c.output("fieldEquator")} times.`,
      `The Raman light at ${c.output("ramanWavelength")} is enhanced in the same way. Together a molecule at a pole gains a factor of ${c.output("efMax")}.`,
      `Averaged over the whole sphere ${c.output("efAverage")} remain. That average is what a covered sphere shows.`,
      `The sphere resonates at ${c.output("resonance")}, far from the laser. A violet laser would gain more. The very large factors reported for such experiments come from narrow gaps between particles, which this page does not include.`,
    ];
  },
  check(c) {
    // |E|² = P cos²θ + Q sin²θ on the surface. The share of the mean of its square in the maximum, for equal laser and Raman fields.
    const P = c.out("fieldPole"), Q = c.out("fieldEquator");
    let mean = 0;
    for (let i = 0; i < 2000; i++) { const u = (i + 0.5) / 2000; mean += (P * u * u + Q * (1 - u * u)) ** 2 / 2000; }
    const share = mean / (P * P);
    return {
      text:
        `The intensity falls from pole to equator almost as cos²θ. Averaging its square over the sphere in 2000 steps leaves ${c.value(100 * share, "%")} of the maximum. The page gives ${c.value((100 * c.out("efAverage")) / c.out("efMax"), "%")}. ` +
        `The maximum must also stay below ${c.value(P, "")}² = ${c.value(P * P, "")}, since the Raman light lies further from the resonance.`,
      pass: Math.abs(share / (c.out("efAverage") / c.out("efMax")) - 1) < 0.02 && c.out("efMax") < P * P,
    };
  },
});
