import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/dof",
  title: "Depth of field of a 10×/0.3 objective on a 6.5 µm camera",
  scenario:
    "A 10×, 0.3 NA dry objective images a tissue section at 520 nm onto a camera with 6.5 µm pixels. The user wants to " +
    "know how far the focus can drift before the image visibly softens.",
  inputs: { na: 0.3, wavelength: 520, magnification: 10, pixelSize: 6.5, n: 1 },
  results: ["waveTerm", "detectorTerm", "total"],
  steps(c) {
    return [
      `Diffraction gives the wave term λ₀n/NA² = ${c.output("waveTerm")}.`,
      `The camera can't resolve blur smaller than a pixel projected to the sample: n e/(M NA) = ${c.output("detectorTerm")}.`,
      `The two add to a depth of field of ${c.output("total")}. Here diffraction dominates; at high magnification the ` +
        "detector term shrinks further.",
    ];
  },
  check(c) {
    const na = c.inputs.na as number;
    const wave = ((c.inputs.wavelength as number) / 1000) / na ** 2;
    const det = (c.inputs.pixelSize as number) / ((c.inputs.magnification as number) * na);
    return {
      text: `0.52 µm/0.3² = ${c.value(wave, "µm")} and 6.5 µm/(10 × 0.3) = ${c.value(det, "µm")}, ${c.value(wave + det, "µm")} in all.`,
      pass: Math.abs((wave + det) / c.out("total") - 1) < 1e-9 && Math.abs(wave / c.out("waveTerm") - 1) < 1e-9,
    };
  },
});
