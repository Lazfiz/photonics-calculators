import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/anti-fog",
  title: "Fog on a camera window",
  scenario:
    "A camera window of crown glass (index 1.52) fogs up on cold mornings. A water-loving coating with an index of 1.33 and 100 nm thickness " +
    "lowers the contact angle of water to 10°. What does the camera see, dry and wet?",
  inputs: { nCoat: 1.33, thickness: 100, contactAngle: 10 },
  results: ["tauDry", "tauWet", "tirFraction", "tirOnsetAngle"],
  steps(c) {
    return [
      `Bare glass fogs because the water stands in small drops. Above a contact angle of ${c.output("tirOnsetAngle")}, the edge of each drop throws light back by total internal reflection.`,
      `At 10° the water spreads to a nearly flat film. The share of the area that returns light is ${c.output("tirFraction", 2)}.`,
      `The wet window passes ${c.output("tauWet")} per face, more than the ${c.output("tauUncoated")} of dry bare glass.`,
      `When dry, the coating also works against reflections and passes ${c.output("tauDry")}. Fingerprints and oil raise the contact angle again, so the window needs cleaning.`,
    ];
  },
  check(c) {
    const r = (a: number, b: number) => ((a - b) / (a + b)) ** 2;
    const top = r(1, 1.333), bottom = r(1.333, 1.52);
    const wet = (100 * (1 - top) * (1 - bottom)) / (1 - top * bottom);
    const onset = (Math.asin(1 / 1.333) * 180) / Math.PI;
    return {
      text:
        `The coating has nearly the index of water and vanishes under it. What remains are the surfaces air to water and water to glass, with ${c.value(100 * top, "%")} and ${c.value(100 * bottom, "%")} of reflection: ` +
        `together they pass ${c.value(wet, "%", 4)}. The critical angle of water is ${c.value(onset, "°")}.`,
      pass: Math.abs(wet - c.out("tauWet")) < 0.1 && Math.abs(onset - c.out("tirOnsetAngle")) < 0.1,
    };
  },
});
