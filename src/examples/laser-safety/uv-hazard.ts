import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/uv-hazard",
  title: "A black light lamp for finding cracks",
  scenario:
    "An inspector searches metal parts for cracks with a 365 nm lamp and a glowing dye. A meter at the inspector's face shows 1 mW/cm², and the lamp is on for 10 minutes a day. " +
    "How much of the daily limit is used?",
  inputs: { wavelength: 365, spectralIrr: 0.001, exposure: 600 },
  results: ["weight", "maxExposure", "hazardRatio"],
  steps(c) {
    return [
      `At 365 nm the risk of a burn on the cornea or skin is small, with a weight of only ${c.output("weight")}. A second limit protects the lens of the eye, and that one counts here.`,
      `At this level it is used up after ${c.output("maxExposure")}, or ${c.value(c.out("maxExposure") / 60, "min", 2)}.`,
      `Ten minutes use ${c.value(100 * c.out("hazardRatio"), "%", 2)} of it. A second round on the same day would exceed the limit.`,
      "The number covers only 365 nm. Cheap or damaged lamps can also send shorter UV, which is far more harmful, and shiny parts reflect the light into the face. UV-blocking glasses belong to this work in any case.",
    ];
  },
  check(c) {
    const uva = 1e4 / 10, skin = 30 / 1.1e-4 / 10;
    return {
      text:
        `1 mW/cm² is 10 W/m². The lens limit of 10 000 J/m² lasts ${c.value(uva, "s", 4)}. The weighted limit of 30 J/m² would last ${c.value(skin, "s")}, so the first one counts.`,
      pass: Math.abs(uva / c.out("maxExposure") - 1) < 1e-6 && skin > uva,
    };
  },
});
