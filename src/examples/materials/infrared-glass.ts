import { defineExample } from "../types";

export default defineExample({
  href: "/materials/infrared-glass",
  title: "A germanium window for a thermal camera",
  scenario:
    "A thermal camera looks through an uncoated germanium window at 10 µm. In summer the housing reaches 60 °C. " +
    "How much of the heat radiation gets through, and does the window need a coating?",
  inputs: { material: "ge", wavelength: 10, temperature: 60 },
  results: ["n", "transmission", "dnDT"],
  steps(c) {
    return [
      `Germanium has a refractive index of ${c.output("n")} at 10 µm. Glass for visible light has about 1.5.`,
      `Such a high index reflects strongly at both surfaces. Only ${c.output("transmission")} gets through, even without any absorption. An anti-reflection coating is needed.`,
      `The index rises by ${c.output("dnDT")}. From 25 to 60 °C that is ${c.value(35 * c.out("dnDT") * 1e-6, "", 2)}, enough to shift the focus of a germanium lens.`,
      "The coefficient was measured at 5.5 µm and is used here at 10 µm, so the index at 60 °C is an estimate. Hot germanium also starts to absorb, which is not included.",
    ];
  },
  check(c) {
    const n = c.out("n");
    const R = ((n - 1) / (n + 1)) ** 2;
    const T = (1 - R) ** 2 / (1 - R ** 2);
    return {
      text:
        `One surface reflects ((n − 1)/(n + 1))² = ${c.value(100 * R, "%")}. Counting all the reflections back and forth between two such surfaces, (1 − R)²/(1 − R²) = ${c.value(100 * T, "%")} gets through.`,
      pass: Math.abs((100 * T) / c.out("transmission") - 1) < 1e-6,
    };
  },
});
