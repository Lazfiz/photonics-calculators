import { defineExample } from "../types";

export default defineExample({
  href: "/materials/optical-glass-catalog",
  title: "N-SF11 as the flint of an achromat: Abbe number and dn/dT",
  scenario:
    "An achromatic doublet for a 633 nm instrument pairs a crown glass with SCHOTT N-SF11 as the flint. The designer " +
    "needs its Abbe number and wants to know how much its index drifts when the instrument warms from 20 °C to 60 °C.",
  inputs: { material: "N-SF11", glass: "N-SF11", wavelength: 632.8, baseTemp: 20, deltaT: 40 },
  results: [["nd", 4], ["abbe", 4], ["catalogAbbe", 4], "deltaN"],
  steps(c) {
    return [
      `At the d, F and C lines N-SF11 has n_d = ${c.output("nd", 4)}, n_F = ${c.output("nF", 4)} and ` +
        `n_C = ${c.output("nC", 4)}.`,
      `Its Abbe number V_d = (n_d − 1)/(n_F − n_C) is ${c.output("abbe", 4)}, matching the catalog's ` +
        `${c.output("catalogAbbe", 4)}. A crown such as N-BK7, with V_d near 64, pairs with it to cancel the primary colour.`,
      `At 633 nm the absolute dn/dT is ${c.output("dndt0")} at 20 °C and changes sign as the glass warms, so over ` +
        `40 K the index moves by only ${c.output("deltaN")}.`,
    ];
  },
  check(c) {
    const V = (c.out("nd") - 1) / (c.out("nF") - c.out("nC"));
    const drift = c.out("meanDnDt") * 1e-6 * (c.inputs.deltaT as number);
    return {
      text:
        `(${c.output("nd", 5)} − 1)/(${c.output("nF", 5)} − ${c.output("nC", 5)}) = ${c.value(V, "", 4)}, and the mean ` +
        `dn/dT of ${c.output("meanDnDt")} times 40 K is ${c.value(drift, "", 3)}.`,
      pass: Math.abs(V / c.out("abbe") - 1) < 1e-9 && Math.abs(V - c.out("catalogAbbe")) < 0.01 &&
        Math.abs(drift / c.out("deltaN") - 1) < 1e-6,
    };
  },
});
