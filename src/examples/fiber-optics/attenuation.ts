import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/attenuation",
  title: "1310 nm or 1550 nm for a 40 km link",
  scenario:
    "A 40 km link over standard single-mode fibre can use 1310 nm optics, which need no dispersion compensation, or 1550 nm " +
    "optics. How much loss does the shorter wavelength cost?",
  inputs: { wavelength: 1310, length: 40, rayleighA: 0.85, geO2: 4, ohPeak: 0.05 },
  results: ["attenuation", "totalLoss", "at1550", "minLossWavelength"],
  steps(c) {
    const other = c.out("at1550") * (c.inputs.length as number);
    return [
      `At 1310 nm the glass loses ${c.output("attenuation")}. Rayleigh scattering makes up ${c.output("rayleigh")} of it.`,
      `Over 40 km that adds up to ${c.output("totalLoss")}, before splices and connectors.`,
      `At 1550 nm the loss is ${c.output("at1550")}, or ${c.value(other, "dB")} over the link.`,
      `Choosing 1310 nm costs ${c.value(c.out("totalLoss") - other, "dB")} of the power budget. The minimum, ` +
        `${c.output("minLoss")}, is at ${c.output("minLossWavelength", 4)}.`,
    ];
  },
  check(c) {
    const ratio = (1550 / (c.inputs.wavelength as number)) ** 4;
    const measured = c.out("at1310") / c.out("at1550");
    return {
      text:
        `Rayleigh scattering goes as 1/λ⁴, so on its own it would be (1550/1310)⁴ = ${c.value(ratio, "")} times stronger at 1310 nm. The ` +
        `total rises ${c.value(measured, "")} times, a little less, mainly because infrared absorption adds loss at 1550 nm.`,
      pass: measured < ratio && measured > 0.8 * ratio && c.out("rayleigh") < c.out("attenuation"),
    };
  },
});
