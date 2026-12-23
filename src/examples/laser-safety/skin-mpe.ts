import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/skin-mpe",
  title: "A hand in a 5 W CO₂ laser beam",
  scenario:
    "During alignment of a 5 W CO₂ laser at 10.6 µm, a hand could cross the 8 mm beam. It would take about 1 s to pull it away. " +
    "Is the skin limit exceeded, and by how much?",
  inputs: { wavelength: 10600, power: 5000, beamDiameter: 8, exposureTime: 1 },
  results: ["radiantExposure", "beamIrradiance", "maxPower", "ratio"],
  steps(c) {
    return [
      `For 1 s at this wavelength the skin limit is ${c.output("radiantExposure")}.`,
      `Averaged over the 3.5 mm measuring aperture, the centre of the beam delivers ` +
        `${c.value(c.out("beamIrradiance") / 1000, "kW/m²")}.`,
      `The beam is ${c.output("ratio")} times over the limit. Only ${c.output("maxPower")} would stay within it.`,
      "Alignment therefore needs a much lower power, or a guard that keeps hands out.",
      "The number is for skin only. The cornea has its own limit, and burning gloves, sleeves or paper are not covered.",
    ];
  },
  check(c) {
    const w = (c.inputs.beamDiameter as number) / 2000;
    const mean = (c.inputs.power as number) / 1000 / (Math.PI * w * w);
    return {
      text:
        `The aperture average has to lie between the mean over the whole beam, P/(πw²) = ${c.value(mean / 1000, "kW/m²")}, and the peak, ` +
        `twice that. Even the mean, held for 1 s, is ${c.value(mean / c.out("radiantExposure"), "")} times the limit.`,
      pass: c.out("beamIrradiance") > mean && c.out("beamIrradiance") < 2 * mean && mean / c.out("radiantExposure") > 1,
    };
  },
});
