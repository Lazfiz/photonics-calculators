import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/coupling-efficiency",
  title: "Focusing a 1550 nm beam into SMF-28",
  scenario:
    "A lens focuses a 1550 nm beam into SMF-28, whose mode field diameter is 10.4 µm. The focused beam has an NA of " +
    "0.1, and the translation stage leaves the spot 1 µm off the core.",
  inputs: { sourceNa: 0.1, mfd: 10.4, lateralOffset: 1, angularMisalign: 0, wavelength: 1550, mediumIndex: 1 },
  results: ["total", "lossDb", "mismatch", "offsetFactor"],
  steps(c) {
    return [
      `The focused spot's waist radius is w₀ = λ / (π NA) = ${c.output("beamWaist")}; ` +
        `the fibre's mode radius is MFD/2 = ${c.output("fiberModeRadius")}.`,
      `Two Gaussian modes of different size overlap as η = (2 w₀ w / (w₀² + w²))² = ${c.output("mismatch", 4)}.`,
      `The ${c.input("lateralOffset")} offset multiplies that by exp(−2d² / (w₀² + w²)) = ${c.output("offsetFactor")}.`,
      `Together ${c.output("total")} of the power reaches the core: an insertion loss of ` +
        `−10 log₁₀ η = ${c.output("lossDb")}.`,
    ];
  },
  check(c) {
    const w0 = c.out("beamWaist");
    const w = c.out("fiberModeRadius");
    const d = c.inputs.lateralOffset as number;
    const approx = (200 * d * d) / (w0 * w0 + w * w); // % lost, small-offset expansion
    const exact = 100 - c.out("offsetFactor");
    return {
      text:
        `The beam's NA of ${c.input("sourceNa")} is close to the fibre mode's own λ/(πw) = ` +
        `${c.output("fiberModeNa", 2)}, so the size mismatch should cost little, and it costs ` +
        `${c.value(100 - c.out("mismatch"), "%", 2)}. For an offset this small the loss is about 2d²/(w₀² + w²) = ` +
        `${c.value(approx, "%", 2)}, against ${c.value(exact, "%", 2)} exact.`,
      pass: c.out("mismatch") > 99 && Math.abs(approx - exact) < 0.2,
    };
  },
});
