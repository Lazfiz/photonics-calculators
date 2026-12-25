import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/specialty-fiber",
  title: "Which fibre carries 2.8 µm light?",
  scenario:
    "The beam of an erbium laser at 2.8 µm has to reach a set-up 20 m away. Silica fibre is opaque at this wavelength. " +
    "Does a fluoride (ZBLAN) fibre do the job, and does it stay single-mode?",
  inputs: { fiber: "zblan", length: 20, wavelength: 2800 },
  results: ["vNumber", "cutoffModel", "mfdModel", "lossDb"],
  steps(c) {
    return [
      `At 2.8 µm the V-number is ${c.output("vNumber")}, below 2.405. The fibre carries one mode, and does so from ${c.output("cutoffModel")} upwards.`,
      `The mode is ${c.output("mfdModel")} wide. The input lens has to be chosen for that spot.`,
      `With the data sheet's typical ${c.output("lossFigure")}, 20 m cost ${c.output("lossDb")}. ${c.value(100 * 10 ** (-c.out("lossDb") / 10), "%")} of the light arrives.`,
      "The figure is given for 2.5 µm. The sheet guarantees only less than 0.2 dB/m, so the loss should be measured on the actual fibre. ZBLAN is also brittle and must be kept dry.",
    ];
  },
  check(c) {
    const V = (2 * Math.PI * 4.5 * 0.19) / 2.8;
    const silica = 7.81e11 * Math.exp(-48.48 / 2.8) / 1000;
    return {
      text:
        `A 9 µm core with NA 0.19 gives V = 2πa·NA/λ = ${c.value(V, "")}. ` +
        `In silica the infrared absorption alone would be ${c.value(silica, "dB/m")} at 2.8 µm. After 20 m nothing would be left.`,
      pass: Math.abs(V / c.out("vNumber") - 1) < 1e-6 && silica > 100 * c.out("lossFigure"),
    };
  },
});
