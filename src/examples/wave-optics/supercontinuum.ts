import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/supercontinuum",
  title: "White light from 15 cm of crystal fibre",
  scenario:
    "Dudley, Genty and Coen (2006) use this case in their review: pulses of 50 fs and 10 kW at 835 nm enter 15 cm of photonic crystal fibre. " +
    "Is the fibre long enough for a supercontinuum, and how far does it reach into the visible?",
  inputs: { wavelength: 835, pulseEnergy: 0.5673, pulseDuration: 50, fiberLength: 15, gamma: 110, beta2: -11.83, beta3: 0.081038 },
  results: ["solitonOrder", "fissionLength", "dispersiveWavelength", "peakPower"],
  steps(c) {
    return [
      `The pulse has ${c.output("peakPower")} at its peak and a soliton number of ${c.output("solitonOrder")}, so it contains several solitons at once.`,
      `They separate after ${c.value(100 * c.out("fissionLength"), "cm")}. The 15 cm are about ${c.value(0.15 / c.out("fissionLength"), "times", 2)} that, long enough for the spectrum to open.`,
      `The first soliton sheds light at ${c.output("dispersiveWavelength")}, which marks the short-wavelength end in this estimate.`,
      "The estimate uses only two dispersion terms. With the full dispersion curve of the fibre the wave lies elsewhere, and only a simulation gives the shape of the spectrum. At a soliton number below about 10 it stays similar from pulse to pulse.",
    ];
  },
  check(c) {
    const t0 = 50 / 1.7627;
    const LD = t0 ** 2 / 11.83e-3 / 1e6;
    const LNL = 1 / (0.11 * 10e3);
    const N = Math.sqrt(LD / LNL);
    return {
      text:
        `A 50 fs sech² pulse has T₀ = ${c.value(t0, "fs")}. The dispersion length T₀²/|β₂| is ${c.value(100 * LD, "cm")}, the nonlinear length 1/(γP) is ${c.value(1000 * LNL, "mm")}. ` +
        `The root of their ratio is ${c.value(N, "")}, and ${c.value(100 * LD, "cm")} divided by it is ${c.value((100 * LD) / N, "cm")}.`,
      pass: Math.abs(N / c.out("solitonOrder") - 1) < 0.002 && Math.abs(LD / N / c.out("fissionLength") - 1) < 0.002,
    };
  },
});
