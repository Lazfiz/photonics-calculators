import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/adaptive-optics",
  title: "Adaptive optics for a 1 km, 10 cm optical link",
  scenario:
    "A 1550 nm link over 1 km of turbulent air (Cn² = 10⁻¹⁴ m^(−2/3), 10 m/s wind) couples into a single-mode fibre " +
    "through a 10 cm aperture. Would a 127-actuator deformable mirror with a 500 Hz loop help?",
  inputs: { c2n: 1e-14, wavelength: 1550, range: 1, diameter: 10, aoActuators: 127, aoBandwidth: 500, windSpeed: 10 },
  results: ["friedParameter", "phaseVarianceOpen", "phaseVarianceAo", "strehlNoAo", "strehlAo"],
  steps(c) {
    return [
      `The Fried parameter is ${c.output("friedParameter")}, so the aperture spans D/r₀ = ${c.output("diameterOverR0")}.`,
      `Uncorrected, the wavefront has ${c.output("phaseVarianceOpen")} of phase variance. Averaged over the turbulence, the Strehl ratio is ` +
        `${c.output("strehlNoAo")}.`,
      `The mirror's actuators sit ${c.output("actuatorPitch")} apart (fitting error ${c.output("phaseVarianceFitting")}), ` +
        `and the 500 Hz loop lags a ${c.output("greenwoodFrequency")} Greenwood frequency (${c.output("phaseVarianceServo")}).`,
      `Together that leaves ${c.output("phaseVarianceAo")} and a Strehl ratio of ${c.output("strehlAo")}, ${c.value(c.out("aoImprovement"), "")} times the uncorrected one. Most of the ` +
        "loss goes away, though at D/r₀ near 1 a tip-tilt mirror alone would already recover much of it.",
    ];
  },
  check(c) {
    const dr0 = c.out("diameterOverR0");
    const open = 1.0299 * dr0 ** (5 / 3);
    const ao = c.out("phaseVarianceFitting") + c.out("phaseVarianceServo");
    // Mean on-axis intensity in Kolmogorov turbulence: the telescope's MTF times exp(−3.44 (x D/r₀)^(5/3)).
    let strehl = 0;
    const n = 2000;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n;
      strehl += (16 / Math.PI / n) * x * (Math.acos(x) - x * Math.sqrt(1 - x * x)) * Math.exp(-3.44 * (x * dr0) ** (5 / 3));
    }
    return {
      text:
        `Noll's 1.0299 (D/r₀)^(5/3) = ${c.value(open, "rad²")}, and the residual is fitting plus servo lag: ` +
        `${c.output("phaseVarianceFitting")} + ${c.output("phaseVarianceServo")} = ${c.value(ao, "rad²")}. ` +
        `Summing the telescope's MTF times exp(−3.44 (x D/r₀)^(5/3)) in 2000 steps gives an uncorrected Strehl ratio of ${c.value(strehl, "")}.`,
      pass: Math.abs(open / c.out("phaseVarianceOpen") - 1) < 1e-4 && Math.abs(ao / c.out("phaseVarianceAo") - 1) < 1e-9 && Math.abs(strehl / c.out("strehlNoAo") - 1) < 1e-4,
    };
  },
});
