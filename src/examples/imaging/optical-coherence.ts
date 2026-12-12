import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/optical-coherence",
  title: "Axial resolution and sensitivity of an 840 nm retinal OCT",
  scenario:
    "A spectral-domain OCT for the retina uses an 840 nm superluminescent diode with 50 nm bandwidth. The eye safety " +
    "limit allows 0.75 mW on the cornea. The interferometer's efficiency is 0.5, the camera's responsivity 0.4 A/W, and " +
    "it runs at 70 000 A-scans per second.",
  inputs: {
    wavelengthNm: 840, bandwidthNm: 50, refractiveIndex: 1.38, sourcePowerMw: 0.75, sampleReflectivity: 0.0001,
    couplingEfficiency: 0.5, detectorResponsivity: 0.4, aScanRateKhz: 70,
  },
  results: ["axialResolutionAir", "axialResolutionSample", "sensitivityDb"],
  steps(c) {
    return [
      `For a Gaussian spectrum the axial resolution is (2 ln 2/π) λ₀²/Δλ = ${c.output("axialResolutionAir")} in air.`,
      `Retinal tissue has a group index of about ${c.input("refractiveIndex")}, so the layers are resolved to ` +
        `${c.output("axialResolutionSample")} in the eye.`,
      `A reflector with R_s = 10⁻⁴ gives a shot-noise SNR of ${c.output("snrDb")}. The weakest reflector it could ` +
        `still detect is ${c.output("sensitivityDb")} below a perfect mirror.`,
    ];
  },
  check(c) {
    const l = c.inputs.wavelengthNm as number;
    const dl = c.inputs.bandwidthNm as number;
    const lc = ((2 * Math.LN2) / Math.PI) * (l * l) / dl / 1000;
    const sens = c.out("snrDb") - 10 * Math.log10(c.inputs.sampleReflectivity as number);
    return {
      text:
        `0.441 × (0.84 µm)²/0.05 µm = ${c.value(lc, "µm")}, and ${c.value(lc, "µm")}/1.38 = ` +
        `${c.value(lc / (c.inputs.refractiveIndex as number), "µm")}. The sensitivity is the SNR plus 10 log₁₀(1/R_s) = ` +
        `${c.value(sens, "dB")}.`,
      pass: Math.abs(lc / c.out("axialResolutionAir") - 1) < 1e-9 && Math.abs(sens - c.out("sensitivityDb")) < 1e-9,
    };
  },
});
