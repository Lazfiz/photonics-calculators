import { defineExample } from "../types";
import { c as c0 } from "../../physics/constants";

export default defineExample({
  href: "/polarization/wire-grid",
  title: "A gold wire grid for 1 THz",
  scenario:
    "A free-standing grid of gold strips, 10 µm wide and repeating every 20 µm, polarizes a 1 THz beam. The wavelength is " +
    "300 µm. Is one grid enough for a polarization measurement at the 1 % level?",
  inputs: { wavelength: 299.8, wireSpacing: 20, stripWidth: 10, stripThickness: 0.5, wireConductivity: 4.1e7 },
  results: ["tPerp", "tPar", "extinctionDb", "periodRatio"],
  steps(c) {
    return [
      `The period is ${c.output("periodRatio")} of the wavelength, so there is no diffraction and the grid acts as a thin sheet.`,
      `With the field across the strips ${c.value(100 * c.out("tPerp"), "%")} passes.`,
      `With the field along them the current in the gold reflects the wave and ${c.value(100 * c.out("tPar"), "%")} leaks through.`,
      `That is an extinction ratio of ${c.output("extinctionDb")}. The leak is below 1 %, and two grids in a row would push it far lower.`,
    ];
  },
  check(c) {
    const p = (c.inputs.wireSpacing as number) * 1e-6, w = (c.inputs.stripWidth as number) * 1e-6;
    const lambda = (c.inputs.wavelength as number) * 1e-6;
    // Perfect metal: reactance over that of free space, x = (p/λ) ln csc(πw/2p), T = 4x²/(1 + 4x²).
    const x = (p / lambda) * Math.log(1 / Math.sin((Math.PI * w) / (2 * p)));
    const ideal = (4 * x * x) / (1 + 4 * x * x);
    return {
      text:
        `At ${c.value(c0 / lambda / 1e12, "THz")} strips of a perfect metal would leak 4x²/(1 + 4x²) = ${c.value(100 * ideal, "%")}, with ` +
        `x = (p/λ) ln csc(πw/2p). Real gold leaks slightly more.`,
      pass: c.out("tPar") > ideal && c.out("tPar") / ideal < 1.15 && c.out("tPar") < 0.01,
    };
  },
});
