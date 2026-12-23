import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/chirped-pulse",
  title: "Compressor half a millimetre out of place",
  scenario:
    "An ytterbium laser at 1030 nm amplifies pulses with 5 nm of bandwidth to 1 mJ. They are stretched a thousand times first, then compressed with a pair of 1740 lines/mm gratings at 60°. " +
    "What does an error of 0.5 mm in the grating distance do?",
  inputs: { wavelength: 1030, inputBandwidth: 5, incidence: 60, compressorOffset: 0.5 },
  results: ["stretchedDuration", "peakStretched", "separation", "recompressed", "peakOut"],
  steps(c) {
    return [
      `With 5 nm of bandwidth the pulse can be as short as ${c.output("transformLimited")}. Stretched, it lasts ${c.output("stretchedDuration")}.`,
      `In the amplifier it then peaks at only ${c.output("peakStretched")}. Unstretched it would be a thousand times that, likely to damage the crystal.`,
      `The gratings undo the stretching at a distance of ${c.output("separation")}.`,
      `Half a millimetre off, the pulse stays at ${c.output("recompressed")}, more than three times too long, and peaks at ${c.output("peakOut")}. The distance therefore sits on a motor and is set by watching the pulse length.`,
    ];
  },
  check(c) {
    const t0 = c.out("transformLimited") * 1e-15;
    const gdd = (t0 * 1000 * t0) / (4 * Math.LN2);
    const left = gdd * (0.5 / c.out("separation"));
    const out = t0 * Math.sqrt(1 + ((4 * Math.LN2 * left) / t0 ** 2) ** 2);
    return {
      text:
        `Stretching ${c.output("transformLimited")} a thousand times takes τ₀τ_s/(4 ln 2) = ${c.value(gdd * 1e24, "ps²")}. An offset of 0.5 in ${c.value(c.out("separation"), "mm")} leaves ` +
        `${c.value((100 * 0.5) / c.out("separation"), "%", 2)} of it, and that stretches the pulse to ${c.value(out * 1e15, "fs", 4)}.`,
      pass: Math.abs((gdd * 1e24) / c.out("stretcherGdd") - 1) < 1e-3 && Math.abs((out * 1e15) / c.out("recompressed") - 1) < 1e-3,
    };
  },
});
