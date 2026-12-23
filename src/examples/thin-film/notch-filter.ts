import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/notch-filter",
  title: "Blocking the 532 nm laser line in a Raman spectrometer",
  scenario:
    "A Raman spectrometer needs the 532 nm laser light cut by a factor of a million, optical density 6. The notch is made of two " +
    "materials with close indices, 1.63 and 1.46, on glass, to keep it narrow. How many layers, and which Raman lines are lost?",
  inputs: { nH: 1.63, nL: 1.46, nSub: 1.52, nInc: 1, notchWl: 532, pairs: 70 },
  results: ["opticalDensity", "notchWidth", ["layerCount", 1], ["pairsOD6", 1]],
  steps(c) {
    const shift = 1e7 / 532 - 1e7 / c.out("notchLong");
    return [
      `Optical density 6 takes at least ${c.output("pairsOD6", 2)} pairs. With 70 pairs, ${c.output("layerCount", 3)} layers, it is ${c.output("opticalDensity")}.`,
      `The notch is ${c.output("notchWidth")} wide, from ${c.output("notchShort")} to ${c.output("notchLong")}.`,
      `Its long edge is ${c.value(shift, "cm⁻¹")} from the laser line. Raman bands closer than that are cut away with the laser light.`,
      "More layers deepen the notch but hardly narrow it. Only a smaller index step does that, at the price of still more layers.",
    ];
  },
  check(c) {
    const T = 1 - stackReflectance(
      Array.from({ length: 70 }, () => [[c.inputs.nH as number, 1], [c.inputs.nL as number, 1]] as const).flat(), c.inputs.nSub as number,
    );
    return {
      text:
        `Carrying the admittance through all layers from the glass outwards leaves a transmission of ${c.value(T, "", 2)}, an optical density of ` +
        `${c.value(-Math.log10(T), "")}.`,
      pass: Math.abs(-Math.log10(T) - c.out("opticalDensity")) < 0.001 && c.out("opticalDensity") > 6,
    };
  },
});
