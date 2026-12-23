import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/mode-matching",
  title: "One lens between a laser and a reference cavity",
  scenario:
    "A 1064 nm laser has a waist of 400 µm radius. The mode of a reference cavity has a waist of 90 µm, 600 mm away. One lens has " +
    "to match the two, and the nearest catalogue lens has a focal length of 125 mm.",
  inputs: { wavelength: 1064, w1: 400, w2: 90, d: 600, f: 125 },
  results: ["matchingFocalLength", "lensToInputWaist", "yourLensDistance", ["yourLensCoupling", 4]],
  steps(c) {
    // Exact match with f = 125 mm: d = 2f + (w₁/w₂ + w₂/w₁)√(f² − f₀²), Kogelnik and Li.
    const f = c.inputs.f as number, m = c.out("magnification");
    const exact = 2 * f + (m + 1 / m) * Math.sqrt(f * f - c.out("shortestFocalLength") ** 2);
    return [
      `No lens shorter than πw₁w₂/λ = ${c.output("shortestFocalLength")} can do it.`,
      `At a distance of 600 mm an exact match needs ${c.output("matchingFocalLength")}, placed ${c.output("lensToInputWaist")} from ` +
        "the laser waist.",
      `The 125 mm lens does best at ${c.output("yourLensDistance")} from the laser waist and couples ${c.output("yourLensCoupling", 4)} of the light.`,
      "The rest shows up as higher-order modes of the cavity. A distance of " +
        `${c.value(exact, "mm")} between the waists would recover it.`,
    ];
  },
  check(c) {
    // Complex beam parameter: from the input waist to the lens, through it and on to the next waist.
    const lambda = 1064e-6; // mm
    const zR = (Math.PI * 0.4 ** 2) / lambda, s = c.out("lensToInputWaist"), f = c.out("matchingFocalLength");
    const d = s * s + zR * zR;
    const invRe = s / d - 1 / f, invIm = -zR / d; // 1/q after the lens
    const m = invRe ** 2 + invIm ** 2;
    const distance = -invRe / m, waist = Math.sqrt(((-invIm / m) * lambda) / Math.PI) * 1e3;
    return {
      text:
        `Following the beam parameter q through the exact lens puts the next waist ${c.value(distance, "mm")} behind it, ` +
        `${c.value(s + distance, "mm")} from the first, with a radius of ${c.value(waist, "µm")}.`,
      pass: Math.abs(s + distance - 600) < 0.01 && Math.abs(waist - 90) < 0.01 && c.out("yourLensCoupling") <= 100,
    };
  },
});
