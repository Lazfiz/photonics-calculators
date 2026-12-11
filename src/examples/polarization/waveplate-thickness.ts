import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/waveplate-thickness",
  title: "A compound zero-order quartz quarter-wave plate for 1550 nm",
  scenario:
    "A quarter-wave plate for 1550 nm is made of crystal quartz. A true zero-order plate would be fragile, so the " +
    "design uses two thicker plates crossed at 90°, whose thicknesses differ by the zero-order value. One plate is " +
    "order 5.",
  inputs: { crystal: "quartz", wavelengthNm: 1550, customRetardance: 0.25, order: 5 },
  results: [["absDn", 4], "zeroOrderThickness", ["orderThickness", 4], ["wholeWaveThickness", 4]],
  steps(c) {
    return [
      `At 1550 nm quartz has |Δn| = ${c.output("absDn", 4)}.`,
      `A quarter wave needs f λ/|Δn| = ${c.output("zeroOrderThickness")}: thin for a free-standing plate.`,
      `The order-5 plate, 5.25 waves, is ${c.output("orderThickness", 4)} thick. Crossed with a whole-wave plate of ` +
        `${c.output("wholeWaveThickness", 4)}, the retardances subtract to a quarter wave.`,
      "The pair keeps a zero-order plate's low sensitivity to wavelength and temperature, at a thickness that is easy " +
        "to handle.",
    ];
  },
  check(c) {
    const l = (c.inputs.wavelengthNm as number) / 1000;
    const dn = c.out("absDn");
    const zero = (0.25 * l) / dn;
    const order = (5.25 * l) / dn;
    return {
      text:
        `0.25 × 1.55 µm/${c.output("absDn", 4)} = ${c.value(zero, "µm")} and 5.25 × 1.55 µm/${c.output("absDn", 4)} = ` +
        `${c.value(order, "µm", 4)}; the difference between the two plates is ${c.value(c.out("orderThickness") - c.out("wholeWaveThickness"), "µm")}, ` +
        "the zero-order thickness.",
      pass: Math.abs(zero / c.out("zeroOrderThickness") - 1) < 1e-9 && Math.abs(order / c.out("orderThickness") - 1) < 1e-9 &&
        Math.abs(c.out("orderThickness") - c.out("wholeWaveThickness") - c.out("zeroOrderThickness")) < 1e-9,
    };
  },
});
