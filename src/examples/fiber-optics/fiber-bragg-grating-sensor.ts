import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-bragg-grating-sensor",
  title: "Strain in a bridge on a cold morning",
  scenario:
    "A fibre Bragg grating at 1550 nm watches a steel girder. Under a truck it is stretched by 200 µε. The night has also cooled it by 15 K. " +
    "What does the wavelength say, and what happens if nobody measures the temperature?",
  inputs: { strain: 200, tempChange: -15, indexModulation: 0.00015 },
  results: ["lambdaB", "strainShift", "tempShift", "totalShift"],
  steps(c) {
    const read = c.out("totalShift") / c.out("strainPm");
    return [
      `The strain shifts the wavelength by ${c.output("strainShift")}, which is ${c.output("strainPm")}.`,
      `The cold shifts it back by ${c.output("tempShift")}. Together ${c.output("totalShift")} remain.`,
      `Read as strain alone, that would be ${c.value(read, "µε")}, less than half the true value. A second grating that feels only the temperature solves this.`,
      "The strain entered is all the strain the fibre feels. A grating glued to steel is also stretched and squeezed when the steel expands or shrinks. That share has to be included.",
    ];
  },
  check(c) {
    const lambda = 2 * 1.447 * 535.6;
    const heat = lambda * 1e3 * (6.165e-6 * -15 + 0.5 * 1.431e-8 * 15 ** 2);
    const stretch = lambda * 1e3 * (1 - c.out("pe")) * 200e-6;
    return {
      text:
        `The grating reflects at 2nΛ = ${c.value(lambda, "nm", 5)}. Of a strain of 200 µε, ${c.value(100 * (1 - c.out("pe")), "%")} act on the wavelength, ${c.value(stretch, "pm")}. ` +
        `Cooling by 15 K gives ${c.value(heat, "pm")}. The sum is ${c.value(stretch + heat, "pm")}.`,
      pass: Math.abs((stretch + heat) / c.out("totalShift") - 1) < 1e-3,
    };
  },
});
