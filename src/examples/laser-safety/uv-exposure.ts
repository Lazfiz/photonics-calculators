import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/uv-exposure",
  title: "UV germicidal lamps above a waiting room",
  scenario:
    "Lamps at 254 nm disinfect the air under the ceiling of a waiting room. Some of the light is scattered down to the people. " +
    "How much may reach a person who sits there for a full working day of 8 h?",
  inputs: { wavelength: 254, exposureTime: 8 },
  results: ["weight", "mpeExposure", "mpeIrradiance"],
  steps(c) {
    return [
      `UV harms the cornea and the skin, most of all at 270 nm. At 254 nm it counts with a weight of ${c.output("weight")}.`,
      `The limit for a whole day is ${c.output("mpeExposure")}. It does not matter whether this comes in one minute or over eight hours.`,
      `Spread over 8 h, that allows ${c.value(c.out("mpeIrradiance") * 1e6, "µW/cm²")}. A UV meter at head height must show less than this everywhere, also when standing.`,
      "The limit is for lamps, for healthy adults and for one day's total. A UV laser has a lower one. Anyone who changes the lamps is much closer to them, so they have to be off by then.",
    ];
  },
  check(c) {
    const dose = 30 / 0.5;
    const E = dose / (8 * 3600);
    return {
      text:
        `The limit is 30 J/m² of weighted light. With a weight of 0.5 that is ${c.value(dose, "J/m²")}, or ${c.value(dose / 10, "mJ/cm²")}. Divided by 28 800 s it gives ${c.value(E * 100, "µW/cm²")}.`,
      pass: Math.abs((dose * 1e-4) / c.out("mpeExposure") - 1) < 1e-6 && Math.abs((E * 1e-4) / c.out("mpeIrradiance") - 1) < 1e-6,
    };
  },
});
