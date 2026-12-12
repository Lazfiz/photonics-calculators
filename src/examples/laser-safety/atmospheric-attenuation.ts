import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/atmospheric-attenuation",
  title: "Can haze be counted on to reduce a 1064 nm hazard at 5 km?",
  scenario:
    "A 1064 nm laser range-finder's hazard distance is being assessed. On a hazy day the visibility is 10 km. How much " +
    "of the beam does the air remove over 5 km?",
  inputs: { wavelength: 1064, distance: 5000, visibility: 10 },
  results: ["extinction", "attenuation", "transmission"],
  steps(c) {
    return [
      `At 10 km visibility Kim's model uses q = ${c.output("kimExponent")}, and aerosols scatter ` +
        `${c.output("aerosol")} at 1064 nm. Air molecules add only ${c.output("rayleigh")}.`,
      `Over 5 km the total extinction of ${c.output("extinction")} removes ${c.output("attenuation")}: ` +
        `${c.output("transmission")} gets through.`,
      "Hazard assessments normally take clear air, because a clear day will come. The attenuation lowers the risk on " +
        "the day but doesn't shorten the hazard distance on paper.",
    ];
  },
  check(c) {
    const aL = c.out("extinction") * (c.inputs.distance as number) / 1000;
    return {
      text: `exp(−${c.output("extinction")} × 5 km) = ${c.value(100 * Math.exp(-aL), "%")}, or 4.343 × αL = ${c.value(10 * Math.log10(Math.E) * aL, "dB")}.`,
      pass: Math.abs((100 * Math.exp(-aL)) / c.out("transmission") - 1) < 1e-9 &&
        Math.abs((10 * Math.log10(Math.E) * aL) / c.out("attenuation") - 1) < 1e-9,
    };
  },
});
