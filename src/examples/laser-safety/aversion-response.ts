import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/aversion-response",
  title: "The blink-reflex limit for a green 532 nm pointer",
  scenario:
    "A green 532 nm laser pointer shines into someone's eye by accident. The blink and turn-away reflex ends the " +
    "exposure within about 0.25 s. How much power can enter the eye in that time without injury?",
  inputs: { wavelength: 532 },
  results: ["radiantExposure", "irradiance", "maxPower"],
  steps(c) {
    return [
      `For visible light and 0.25 s the retinal limit is H = 18 t^0.75 J/m² = ${c.output("radiantExposure")} at ` +
        "the cornea.",
      `Spread over the 0.25 s, that is an irradiance of ${c.output("irradiance")}, averaged over a ` +
        `${c.output("aperture", 1)} pupil.`,
      `Through that aperture it allows ${c.output("maxPower")}. This is where the 1 mW Class 2 limit comes from. ` +
        "A pointer above 1 mW exceeds the exposure limit before the blink ends it, and staring into one defeats the reflex.",
    ];
  },
  check(c) {
    const t = 0.25;
    const H = 18 * t ** 0.75;
    const p = (H / t) * Math.PI * (3.5e-3) ** 2 * 1e3;
    return {
      text:
        `18 × 0.25^0.75 = ${c.value(H, "J/m²", 4)}; divided by 0.25 s and multiplied by π(3.5 mm)², that is ` +
        `${c.value(p, "mW", 4)}.`,
      pass: Math.abs(H / 10 / c.out("radiantExposure") - 1) < 1e-9 && Math.abs(p / c.out("maxPower") - 1) < 1e-9,
    };
  },
});
