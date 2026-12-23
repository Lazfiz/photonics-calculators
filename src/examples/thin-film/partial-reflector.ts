import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/partial-reflector",
  title: "Antireflection layer for a silicon lens",
  scenario:
    "A silicon lens (n = 3.42) for submillimetre light at 0.85 THz is coated with a layer of n = 1.62. A Proc. SPIE paper of 2014 on such lenses prints a layer of " +
    "54 µm and a reflectance of 2 %, against 30 % uncoated. The page ends at 100 µm, so a tenth of the wavelength, 35.27 µm, is used.",
  inputs: { nFilm: 1.62, nSub: 3.42, nInc: 1, thicknessRatio: 1, designWl: 35270 },
  results: ["quarterWaveR", "thickness"],
  steps(c) {
    const ideal = Math.sqrt(3.42);
    return [
      `A quarter wave in the film is λ/(4n) = ${c.value(c.out("thickness") / 1e3, "µm")}. At the real wavelength, ten times longer, that is ${c.value(c.out("thickness") / 100, "µm")}.`,
      `The two surfaces of the film then reflect in opposite phase and leave ${c.output("quarterWaveR")}.`,
      `They would cancel completely at an index of √3.42 = ${c.value(ideal, "")}. The layer has 1.62, and the last 2 % is the price of that.`,
      "A single layer works at one wavelength only. Away from it the reflectance climbs back towards that of bare silicon.",
    ];
  },
  check(c) {
    const bare = 100 * ((3.42 - 1) / (3.42 + 1)) ** 2;
    const r1 = (1.62 - 1) / (1.62 + 1), r2 = (3.42 - 1.62) / (3.42 + 1.62);
    const coated = 100 * ((r2 - r1) / (1 - r1 * r2)) ** 2;
    return {
      text:
        `The paper prints 54 µm, 2 % and 30 %. The two surface reflections, ${c.value(r1, "")} and ${c.value(r2, "")} in amplitude, subtract to ${c.value(coated, "%")}. ` +
        `Bare silicon gives ${c.value(bare, "%")}.`,
      pass: Math.abs(coated / c.out("quarterWaveR") - 1) < 1e-9 && Math.abs(coated - 2) < 0.5 && Math.abs(bare - 30) < 0.5 && Math.abs(c.out("thickness") / 100 - 54) < 0.5,
    };
  },
});
