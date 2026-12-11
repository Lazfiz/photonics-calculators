import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/chromatic-dispersion",
  title: "Can 10 Gb/s cross 40 km of standard fibre without compensation?",
  scenario:
    "A 10 Gb/s link at 1550 nm runs over 40 km of standard single-mode fibre (λ₀ = 1310 nm, S₀ = 0.092 ps/(nm²·km)). " +
    "The DFB laser's spectrum is 0.01 nm rms and its pulses are 50 ps FWHM. Is a dispersion-compensating module needed?",
  inputs: {
    dispersionSlope: 0.092, zeroDispWavelength: 1310, length: 40, wavelength: 1550, sourceLineWidth: 0.01, pulseWidth: 50,
    bitRate: 10,
  },
  results: ["dispersion", "accumulated", "outputWidth", "bitRateOptimum", "penalty"],
  steps(c) {
    return [
      `At 1550 nm the fibre's dispersion is D = ${c.output("dispersion")}; over 40 km that adds up to ` +
        `${c.output("accumulated")}.`,
      `The 50 ps pulses spread to ${c.output("outputWidth")} rms by the far end.`,
      `With the best input pulse the link would carry at most ${c.output("bitRateOptimum")}, below the 10 Gb/s it runs.`,
      `At 10 Gb/s the dispersion penalty is ${c.output("penalty")}, more than the 1 to 2 dB most link budgets allow. ` +
        "The link needs compensation, or a shorter span.",
    ];
  },
  check(c) {
    const S0 = c.inputs.dispersionSlope as number;
    const l0 = c.inputs.zeroDispWavelength as number;
    const l = c.inputs.wavelength as number;
    const D = (S0 / 4) * (l - l0 ** 4 / l ** 3);
    return {
      text:
        `The standard fit D = (S₀/4)(λ − λ₀⁴/λ³) gives ${c.value(D, "ps/(nm·km)")}, and D × 40 km = ` +
        `${c.value(D * (c.inputs.length as number), "ps/nm")}.`,
      pass: Math.abs(D / c.out("dispersion") - 1) < 1e-9 &&
        Math.abs((D * (c.inputs.length as number)) / c.out("accumulated") - 1) < 1e-9 && c.out("bitRateOptimum") < 10,
    };
  },
});
