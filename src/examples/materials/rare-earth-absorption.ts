import { m_u } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/rare-earth-absorption",
  title: "Pump absorption in a cladding-pumped ytterbium fibre",
  scenario:
    "A ytterbium fibre has a 10 µm core with 1 wt% of ytterbium inside a 125 µm cladding. Pump light at 976 nm fills the whole cladding, so only 0.64 % of it overlaps the core. " +
    "Are 3 m of fibre enough to absorb the pump?",
  inputs: { line: "Yb976", dopantConcentration: 10000, overlap: 0.0064, length: 3 },
  results: ["ionDensity", "absorption", "loss", "transmission"],
  steps(c) {
    return [
      `One weight percent corresponds to ${c.output("ionDensity")}.`,
      `Weighted with the small overlap, the fibre absorbs ${c.output("absorption")}.`,
      `Over 3 m that makes ${c.output("loss")}, and ${c.output("transmission")} of the pump is left.`,
      "This is the absorption without excitation. In a working laser part of the ions are excited and absorb less, and the line is only a few nanometres wide, " +
        "so the pump diodes must stay on it.",
    ];
  },
  check(c) {
    const density = (0.01 * 2200) / (173.045 * m_u);
    const core = c.out("absorption") / 0.0064;
    return {
      text:
        `The overlap is the ratio of the areas, (10/125)² = ${c.value((10 / 125) ** 2, "")}. Silica weighs 2.2 g/cm³ and ytterbium 173 u, so 1 wt% is ${c.value(density, "m⁻³")}. ` +
        `Pumped directly into the core, the same fibre would absorb ${c.value(core, "dB/m")}.`,
      pass: Math.abs(density / c.out("ionDensity") - 1) < 0.005 && Math.abs(c.out("loss") / c.out("absorption") - 3) < 1e-6,
    };
  },
});
