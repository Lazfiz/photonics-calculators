import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/polarization-mode-dispersion",
  title: "PMD of a 600 km route at 10 Gb/s",
  scenario:
    "An amplified 600 km route uses fibre with a PMD coefficient of 0.2 ps/√km. It carries 10 Gb/s on–off keying without " +
    "electronic equalisation. Does PMD limit it, and would it at 40 Gb/s?",
  inputs: { pmdCoeff: 0.2, length: 600, bitRate: 10, maxToMean: 3 },
  results: ["meanDgd", "meanOverBitPeriod", "pmdLimitedLength", "outagePerYear"],
  steps(c) {
    return [
      `The mean delay between the polarizations grows with the square root of length: 0.2 × √600 = ${c.output("meanDgd")}.`,
      `A bit lasts ${c.value(1000 / (c.inputs.bitRate as number), "ps")}, so the mean delay is ${c.output("meanOverBitPeriod")} of it, inside the usual limit of 0.1.`,
      `The delay wanders. It exceeds three times its mean, ${c.output("maxDgd")}, for about ${c.output("outagePerYear")}.`,
      `The limit of 0.1 is reached at ${c.output("pmdLimitedLength", 4)}. At 40 Gb/s the reach is 16 times shorter, ` +
        `${c.value(c.out("pmdLimitedLength") / 16, "km")}, and this route would fail.`,
    ];
  },
  check(c) {
    const T = 1000 / (c.inputs.bitRate as number);
    const scale = ((0.1 * T) / c.out("meanDgd")) ** 2;
    const reach = scale * (c.inputs.length as number);
    return {
      text:
        `The route uses ${c.value(c.out("meanDgd"), "ps")} of an allowed ${c.value(0.1 * T, "ps")}. Length goes as the square, so it could be ` +
        `${c.value(scale, "")} times longer: ${c.value(reach, "km", 4)}.`,
      pass: Math.abs(reach / c.out("pmdLimitedLength") - 1) < 1e-9 && c.out("pmdLimitedLength") / 16 < (c.inputs.length as number),
    };
  },
});
