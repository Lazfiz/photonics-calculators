import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-bandwidth",
  title: "10 Gb/s over 300 m of OM4 fibre",
  scenario:
    "A data centre connects two rooms 300 m apart with OM4 multimode fibre, rated at 4700 MHz·km. The transceivers send 10 Gb/s at 850 nm with a spectral width of 0.3 nm rms. " +
    "Is there enough margin?",
  inputs: { fiberType: "OM4", length: 0.3, wavelength: 850, sourceLinewidth: 0.3, modalBW: 4700, bitRate: 10 },
  results: ["bitRateLimit", "reach", "modalWidth", "chromaticWidth", "combinedWidth"],
  steps(c) {
    return [
      `The modes arrive at slightly different times and widen each pulse by ${c.output("modalWidth")} rms.`,
      `At 850 nm glass also spreads the colours of the source, at ${c.output("dispersion")}. That adds ${c.output("chromaticWidth")}, almost as much.`,
      `Together they make ${c.output("combinedWidth")}. The link can carry ${c.output("bitRateLimit")}, so 10 Gb/s fit.`,
      `At 10 Gb/s the fibre would reach ${c.value(c.out("reach") * 1000, "m")}. Connectors, noise and ageing take their share of that, and standards allow less.`,
    ];
  },
  check(c) {
    const chromatic = Math.abs(c.out("dispersion")) * 0.3 * 0.3;
    const total = Math.hypot(c.out("modalWidth"), chromatic);
    return {
      text:
        `The colours spread by ${c.value(Math.abs(c.out("dispersion")), "")} × 0.3 km × 0.3 nm = ${c.value(chromatic, "ps")}, a little below the figure above, which also counts the width of the pulse itself. ` +
        `With 4Bσ = 1, ${c.value(total, "ps")} allows ${c.value(250 / total, "Gb/s")}.`,
      pass: Math.abs(chromatic / c.out("chromaticWidth") - 1) < 0.1 && Math.abs(250 / total / c.out("bitRateLimit") - 1) < 0.05,
    };
  },
});
