import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/environmental-stability",
  title: "A 550 nm filter that drifts with the weather",
  scenario:
    "A filter evaporated without ion assistance has porous layers: only 85 % of the volume is solid. It is centred on 550 nm in vacuum. " +
    "In humid air the pores fill with water. How far does the filter move, compared with heating it to 60 °C?",
  inputs: { designWl: 550, tempC: 60, fill: 100, pH: 0.85, pL: 0.85 },
  results: ["shiftWet", "shiftHot", "shiftBothPct", "wetH"],
  steps(c) {
    return [
      `Water in the pores raises the high index from 2.35 to ${c.output("wetH")} and the low one from 1.45 to ${c.output("wetL")}.`,
      `The centre moves by ${c.output("shiftWet")} to longer wavelengths. A 10 nm wide filter would miss its line completely.`,
      `Heating the dry filter to 60 °C moves it by only ${c.output("shiftHot")}.`,
      "Moisture is therefore the main problem of such coatings. Ion-assisted or sputtered layers are nearly free of pores, and the shift shrinks with the pore volume. The other way is to seal the filter behind a cover glass.",
    ];
  },
  check(c) {
    const rise = 0.15 * (1.333 - 1);
    const shift = (550 * (rise / 2.35 + rise / 1.45)) / 2;
    return {
      text:
        `The pores are 15 % of the volume and change from air to water, so each index rises by 0.15 × 0.333 = ${c.value(rise, "")}. ` +
        `The optical thickness grows by ${c.value((100 * rise) / 2.35, "%")} in one layer and ${c.value((100 * rise) / 1.45, "%")} in the other. The mean of both, times 550 nm, is ${c.value(shift, "nm")}.`,
      pass: Math.abs(shift / c.out("shiftWet") - 1) < 0.01,
    };
  },
});
