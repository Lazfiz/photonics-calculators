import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/mode-locked-laser",
  title: "Pulse energy and bandwidth of a 1 W ytterbium oscillator",
  scenario:
    "An ytterbium oscillator at 1030 nm gives 1 W in 100 fs pulses at 80 MHz. An optics order needs the peak power, and the " +
    "bandwidth the mirrors have to reflect without stretching the pulse.",
  inputs: { shape: "sech2", cavity: "linear", repRate: 80, pulseDuration: 100, wavelength: 1030, avgPower: 1000 },
  results: ["pulseEnergy", "peakPower", "bandwidthWavelength", "cavityLength"],
  steps(c) {
    return [
      `Each pulse carries P/f = ${c.output("pulseEnergy")}.`,
      `A sech² pulse of that energy peaks at 0.88 E/τ = ${c.output("peakPower")}, although the average is only 1 W.`,
      `The shortest spectrum for 100 fs is ${c.output("bandwidthFrequency")} or ${c.output("bandwidthWavelength")} wide. Mirrors have to ` +
        "cover several times that, because the wings of the spectrum count too.",
      `One pulse runs back and forth in the cavity, so c/2f = ${c.output("cavityLength")} of optical length sets the 80 MHz.`,
    ];
  },
  check(c) {
    // Area under P₀ sech²(t/T₀) with the FWHM of the input, summed in steps of T₀/100.
    const T0 = (c.inputs.pulseDuration as number) / (2 * Math.acosh(Math.SQRT2));
    let sum = 0;
    for (let i = -2000; i <= 2000; i++) sum += T0 / 100 / Math.cosh(i / 100) ** 2;
    const energy = c.out("peakPower") * 1e3 * sum * 1e-15 * 1e9;
    const product = c.out("bandwidthFrequency") * (c.inputs.pulseDuration as number) * 1e-3;
    return {
      text:
        `Summing the power of the pulse over time gives back ${c.value(energy, "nJ")}. Bandwidth times duration is ${c.value(product, "")}, ` +
        "the smallest value a sech² pulse can have.",
      pass: Math.abs(energy / c.out("pulseEnergy") - 1) < 1e-3 && Math.abs(product - 0.315) < 0.001,
    };
  },
});
