import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/super-resolution",
  title: "STED microscope with a red dye",
  scenario:
    "A STED microscope excites a red dye at 640 nm and depletes it with a ring of light at 775 nm. The objective has an NA of 1.4. " +
    "The ring is 40 times stronger than the saturation intensity of the dye. How fine does the spot get?",
  inputs: { wavelength: 640, stedWavelength: 775, stedDepletion: 40 },
  results: ["abbe", "sted", "axial"],
  steps(c) {
    return [
      `Without the ring the spot is λ/(2NA) = ${c.output("abbe")} wide.`,
      `The ring switches off the dye everywhere but in its dark centre. The glowing spot shrinks to ${c.output("sted")}.`,
      `Along the axis nothing is gained with this ring: ${c.output("axial")} remain.`,
      "The size falls with the square root of the intensity. Half of it would take four times the power, and the dye bleaches faster, so the dye normally sets the limit.",
    ];
  },
  check(c) {
    const ring = 775 / 2.8;
    const spot = 1 / Math.sqrt(1 / c.out("abbe") ** 2 + 40 / ring ** 2);
    const more = 1 / Math.sqrt(1 / c.out("abbe") ** 2 + 160 / ring ** 2);
    return {
      text:
        `The ring itself is limited to 775/2.8 = ${c.value(ring, "nm")}. Adding the two as 1/d² = 1/${c.value(c.out("abbe"), "")}² + 40/${c.value(ring, "")}² gives ${c.value(spot, "nm")}. ` +
        `With four times the intensity it would be ${c.value(more, "nm")}.`,
      pass: Math.abs(spot / c.out("sted") - 1) < 1e-3 && Math.abs(more / spot - 0.5) < 0.02,
    };
  },
});
