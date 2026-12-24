import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/rare-earth-doped",
  title: "Erbium preamplifier with 4 m of fibre",
  scenario:
    "A preamplifier should raise a −30 dBm signal at 1550 nm by about 20 dB. It uses 4 m of fibre with 1000 ppm of erbium and a 200 mW pump at 980 nm. " +
    "Is the fibre long enough, and how much noise does it add?",
  inputs: { dopant: "Er", fiberLength: 4, pumpPower: 200, signalPower: -30 },
  results: ["gain", "fullInversionGain", "noiseFigure", "pumpAbsorption"],
  steps(c) {
    return [
      `Without the pump the erbium would absorb the signal, ${c.output("signalAbsorption")}.`,
      `200 mW are far above the ${c.output("saturationPump")} that saturate the pump transition, so nearly all ions are excited. The gain is ${c.output("gain")}, close to the ${c.output("fullInversionGain")} of full inversion.`,
      `The noise figure of ${c.output("noiseFigure")} is almost the quantum limit. Loss in front of the fibre adds to it in full, so the input isolator should have little.`,
      "The gain grows with the length, but above about 30 dB the amplifier starts to amplify its own spontaneous light. More length then costs pump power and gives no more gain.",
    ];
  },
  check(c) {
    const a = c.out("signalAbsorption"), g = (a * 3) / 2.2;
    const inverted = 200 / (200 + c.out("saturationPump"));
    const gain = ((a + g) * inverted - a) * 4;
    return {
      text:
        `With a pump of 200 mW against ${c.output("saturationPump")}, a share of ${c.value(100 * inverted, "%")} of the ions is excited. Emission is 3.0/2.2 times as strong as absorption, ` +
        `so each metre gains ${c.value(gain / 4, "dB")}, and 4 m gain ${c.value(gain, "dB")}.`,
      pass: Math.abs(gain - c.out("gain")) < 0.1,
    };
  },
});
