import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/wavelength-separation",
  title: "Splitting 532 nm from 1064 nm after a doubling crystal",
  scenario:
    "Behind a frequency-doubling crystal, a mirror should reflect the green light at 532 nm and let the remaining 1064 nm through. " +
    "It is made of eight pairs of quarter-wave layers with indices of 2.35 and 1.45. How well does it separate the two?",
  inputs: { numPairs: 8, designWl: 532, sepRatio: 2 },
  results: ["lambda2", "reflectanceA1", "transmittanceA2", "minRatio"],
  steps(c) {
    return [
      `Eight pairs reflect ${c.output("reflectanceA1")} of the green light.`,
      `At ${c.output("lambda2")} the same layers are only an eighth of a wave thick. They hardly reflect, and ${c.output("transmittanceA2")} passes.`,
      `The two colours are far apart. A mirror of this kind needs a ratio of at least ${c.output("minRatio")}, and here it is 2.`,
      `The other way round is harder: layers for 1064 nm are half a wave thick at 532 nm, where small thickness errors spoil the transmission. Here about ${c.value(100 - c.out("transmittanceA2"), "%", 2)} ` +
        "of the infrared is reflected along with the green, so a second mirror or a filter usually follows.",
    ];
  },
  check(c) {
    const layers = Array.from({ length: 16 }, (_, i) => [i % 2 ? 1.45 : 2.35, 1] as const);
    const green = 100 * stackReflectance(layers, 1.52);
    const infrared = 100 * (1 - stackReflectance(layers, 1.52, 0.5));
    const half = (2 / Math.PI) * Math.asin((2.35 - 1.45) / (2.35 + 1.45));
    return {
      text:
        `Carrying the light through the 16 layers one by one gives ${c.value(green, "%", 4)} reflected at 532 nm and ${c.value(infrared, "%")} passed at 1064 nm. ` +
        `The reflecting band spans a ratio of ${c.value((1 + half) / (1 - half), "")}, the smallest ratio quoted above.`,
      pass: Math.abs(green - c.out("reflectanceA1")) < 0.01 && Math.abs(infrared - c.out("transmittanceA2")) < 0.05 && Math.abs((1 + half) / (1 - half) / c.out("minRatio") - 1) < 1e-3,
    };
  },
});
