import { defineExample } from "../types";

export default defineExample({
  href: "/materials/transparency-range",
  title: "An uncoated ZnSe window for a CO₂ laser",
  scenario:
    "A CO₂ laser at 10.6 µm needs a window. ZnSe is the usual choice. Does it transmit there, and how much does an " +
    "uncoated window lose to reflection?",
  inputs: { material: "znse", wavelength: 10600 },
  results: ["n", "reflectance", "transmission"],
  steps(c) {
    return [
      `10.6 µm lies inside ZnSe's transmission band, where its index is n = ${c.output("n")}.`,
      `That high index reflects ((n − 1)/(n + 1))² = ${c.output("reflectance")} at each surface.`,
      `With both surfaces and their multiple reflections, an uncoated window passes only ${c.output("transmission")}. ` +
        "CO₂ laser windows are AR-coated for this reason.",
    ];
  },
  check(c) {
    const n = c.out("n");
    const R = 100 * ((n - 1) / (n + 1)) ** 2;
    const T = (100 * 2 * n) / (n * n + 1);
    const naive = 100 * (1 - R / 100) ** 2;
    return {
      text:
        `R = ${c.value(R, "%")} per surface and 2n/(n² + 1) = ${c.value(T, "%")}. Two single passes alone would give ` +
        `${c.value(naive, "%")}; the light reflected back and forth adds the difference.`,
      pass: Math.abs(R / c.out("reflectance") - 1) < 1e-9 && Math.abs(T / c.out("transmission") - 1) < 1e-9 && T > naive,
    };
  },
});
