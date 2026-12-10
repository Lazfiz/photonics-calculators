import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/beam-diameter-conversion",
  title: "From a profiler's FWHM to the 1/e diameter of laser safety",
  scenario:
    "A camera beam profiler reports a 1.2 mm FWHM for a Gaussian beam. The safety limits of IEC 60825-1 and ANSI Z136.1 " +
    "take the beam diameter at the 1/e points, which hold 63 % of the power; the optics datasheets use 1/e².",
  inputs: { inputValue: 1.2, inputType: "fwhm" },
  results: ["d1e2", "d1e", "p1e"],
  steps(c) {
    return [
      `For a Gaussian profile exp(−2r²/w²), the FWHM is w√(2 ln 2), so w = ${c.output("w")} and the 1/e² diameter 2w is ` +
        `${c.output("d1e2")}.`,
      `The intensity falls to 1/e at r = w/√2, so the 1/e diameter is ${c.output("d1e")}.`,
      `The power inside a circle of radius r is 1 − exp(−2r²/w²): ${c.output("p1e2")} inside the 1/e² diameter, ` +
        `${c.output("p1e")} inside the 1/e diameter and ${c.output("pFwhm")} inside the FWHM.`,
    ];
  },
  check(c) {
    const d1e2 = c.out("d1e2");
    return {
      text:
        `${c.output("d1e2")}/√2 = ${c.value(d1e2 / Math.SQRT2, "mm")} and ${c.output("d1e2")} × √(ln 2/2) = ` +
        `${c.value(d1e2 * Math.sqrt(Math.LN2 / 2), "mm")}, the FWHM entered. Using the FWHM as the safety diameter would ` +
        "understate the beam by a factor of 1.2.",
      pass: Math.abs(d1e2 / Math.SQRT2 / c.out("d1e") - 1) < 1e-9 &&
        Math.abs((d1e2 * Math.sqrt(Math.LN2 / 2)) / (c.inputs.inputValue as number) - 1) < 1e-9,
    };
  },
});
