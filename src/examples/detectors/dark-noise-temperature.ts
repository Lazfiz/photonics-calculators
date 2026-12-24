import { k_B_eV } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/dark-noise-temperature",
  title: "A silicon photodiode in a hot housing",
  scenario:
    "A silicon photodiode has 2 nA of dark current at 25 °C. The sensor must work outdoors from −40 to 80 °C with a bandwidth of 10 kHz. " +
    "How much do dark current and noise change?",
  inputs: { darkCurrent25: 2, bandwidth: 10000 },
  results: ["darkHot", "darkCold", "noise25", "ratio"],
  steps(c) {
    return [
      `At 80 °C the dark current is ${c.output("darkHot")}. At −40 °C only ${c.value(c.out("darkCold") * 1000, "pA")} remain.`,
      `Between the two ends lies a factor of ${c.output("ratio")}.`,
      `The shot noise follows the square root. It is ${c.value(c.out("noise25") / 1000, "pA")} at 25 °C and ${c.value((c.out("noise25") / 1000) * Math.sqrt(c.out("darkHot") / c.out("dark25")), "pA")} at 80 °C.`,
      "The slow drift of the dark current itself is usually the larger problem. Modulated light removes it, and a zero reading taken at each temperature does too.",
    ];
  },
  check(c) {
    const gap = (T: number) => 1.17 - (4.73e-4 * T * T) / (T + 636);
    const ni = (T: number) => T ** 1.5 * Math.exp(-gap(T) / (2 * k_B_eV * T));
    const byHand = ni(353.15) / ni(298.15);
    const doubling = (55 * Math.LN2) / Math.log(c.out("darkHot") / c.out("dark25"));
    return {
      text:
        `T^1.5 · exp(−E_g/2k_BT) grows by ${c.value(byHand, "")} from 25 to 80 °C, against ${c.value(c.out("darkHot") / c.out("dark25"), "")} from the page. ` +
        `That is a doubling every ${c.value(doubling, "°C", 2)}, in line with the common rule of about 10 °C for silicon.`,
      pass: Math.abs(byHand / (c.out("darkHot") / c.out("dark25")) - 1) < 5e-3 && doubling > 8 && doubling < 11,
    };
  },
});
