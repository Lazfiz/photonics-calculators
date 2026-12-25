import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/wavelength-selection",
  title: "Does a longer wavelength help in fog?",
  scenario:
    "A 500 m link between two buildings has to keep working in fog with 400 m visibility. " +
    "A supplier claims that 1550 nm gets through fog better than 850 nm. Does it?",
  inputs: { range: 0.5, visibility: 0.4 },
  results: ["loss850", "loss1550", "limit850", "limit1550", "score850", "score1550"],
  steps(c) {
    return [
      `At 850 nm the fog takes ${c.output("loss850")}, at 1550 nm ${c.output("loss1550")}. There is no real difference.`,
      "Fog droplets are larger than either wavelength, so they scatter all colours alike. Longer wavelengths win only in haze, at visibilities above about half a kilometre.",
      `The reason to choose 1550 nm is another one. Its Class 1 limit for a point source is ${c.output("limit1550")}, against ${c.output("limit850")} at 850 nm. More transmitter power may therefore be used.`,
      `The page's score turns that into ${c.value(c.out("score1550"), "points", 2)} against ${c.value(c.out("score850"), "points", 2)}. The score also holds rated opinions on cost and components, so treat it as a first sorting. The classification of a real transmitter needs its own check.`,
    ];
  },
  check(c) {
    const loss = ((10 * Math.log10(Math.E) * -Math.log(0.02)) / 0.4) * 0.5;
    return {
      text:
        `Visibility is the distance over which contrast falls to 2 %. That is a loss of ${c.value(-10 * Math.log10(0.02), "dB")} per 400 m, or ${c.value(loss, "dB")} over 500 m at any wavelength.`,
      pass: Math.abs(loss / c.out("loss1550") - 1) < 0.005 && Math.abs(loss / c.out("loss850") - 1) < 0.005,
    };
  },
});
