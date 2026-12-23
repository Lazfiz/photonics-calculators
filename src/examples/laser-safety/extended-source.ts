import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/extended-source",
  title: "How much a diffuser relaxes the limit for an 850 nm illuminator",
  scenario:
    "An 850 nm illuminator for a machine-vision camera sends its laser light through a diffuser. From the nearest place an eye can be, the lit surface " +
    "spans 30 mrad. How does the 10 s limit compare with that of a bare point-like beam?",
  inputs: { wavelength: 850, alpha: 30, exposureTime: 10 },
  results: ["ce", "limitRatio", "pointPower", "extendedPower"],
  steps(c) {
    return [
      `The eye images a point-like beam onto a tiny spot. The limit is then ${c.value(c.out("pointPower") * 1e3, "mW")} through a 7 mm pupil.`,
      `A source of 30 mrad is imaged ${c.output("ce", 2)} times wider than the smallest spot of 1.5 mrad. That is the correction factor C_E.`,
      `The limit rises by about the same factor, ${c.output("limitRatio")} times, to ${c.value(c.out("extendedPower") * 1e3, "mW")}.`,
      "The gain holds only while the diffuser is in place. If it cracks or falls off, the point-source limit applies again, so products watch for that. Longer viewing and " +
        "skin exposure are separate limits, and a real diffuser may show bright spots smaller than 30 mrad.",
    ];
  },
  check(c) {
    const cA = 10 ** (0.002 * (850 - 700));
    const point = 10 * cA * 10, extended = 18 * cA * 20 * 10 ** 0.75;
    const mW = (J: number) => (J / 10) * Math.PI * 0.0035 ** 2 * 1e3;
    return {
      text:
        `By hand from the ICNIRP 2013 table: C_A = 10^0.3 = ${c.value(cA, "")}. The point limit 10·C_A·t is ${c.value(point, "J/m²")} and the extended one, ` +
        `18·C_A·C_E·t^0.75, ${c.value(extended, "J/m²")}. Over 10 s and a 7 mm pupil these are ${c.value(mW(point), "mW")} and ${c.value(mW(extended), "mW")}.`,
      pass: Math.abs(mW(point) / 1e3 / c.out("pointPower") - 1) < 1e-3 && Math.abs(mW(extended) / 1e3 / c.out("extendedPower") - 1) < 1e-3,
    };
  },
});
