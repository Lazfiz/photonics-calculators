import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polymer-polarizer",
  title: "Thinner polarizing film for a display",
  scenario:
    "A display maker wants to cut the polarizing film from 25 to 20 µm. The dye in it absorbs 0.3 per µm along the stretched direction and 40 times less across it. " +
    "What happens to brightness and contrast?",
  inputs: { thickness: 20, absorptionCoeff: 0.3, dichroicRatio: 40 },
  results: ["k1", "extinctionDb", "single", "parallel"],
  steps(c) {
    return [
      `The film passes ${c.value(100 * c.out("k1"), "%")} of the light with the right polarization, faces included. At 25 µm it is ${c.value(100 * c.out("k1") * Math.exp(-0.3 * 5 / 40), "%")}.`,
      `The wrong polarization is held back by ${c.output("extinctionDb")}, a ratio of ${c.value(10 ** (c.out("extinctionDb") / 10), "", 2)} to 1.`,
      `Unpolarized light from the backlight passes one sheet with ${c.value(100 * c.out("single"), "%")} and two parallel sheets with ${c.value(100 * c.out("parallel"), "%")}.`,
      `The thinner film gains ${c.value(100 * (Math.exp((0.3 * 5) / 40) - 1), "%", 2)} of brightness per sheet and loses three quarters of the contrast. For most displays that is a poor trade; a dye with a higher ratio helps both.`,
    ];
  },
  check(c) {
    const per = (10 / Math.LN10) * 0.3 * (1 - 1 / 40);
    return {
      text:
        `The extinction grows by 0.3 × (1 − 1/40) × 4.34 = ${c.value(per, "dB")} per µm, which makes ${c.value(per * 20, "dB")} at 20 µm and ${c.value(per * 25, "dB")} at 25 µm. ` +
        `The difference is a factor of ${c.value(10 ** (per / 2), "")}.`,
      pass: Math.abs(per * 20 - c.out("extinctionDb")) < 0.1 && 10 ** (per / 2) > 4,
    };
  },
});
