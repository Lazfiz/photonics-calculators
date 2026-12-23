import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/soliton",
  title: "Launch power for a 176 fs soliton",
  scenario:
    "A pulse with a half-width T₀ of 100 fs, or 176 fs at half maximum, is to travel 100 m of fibre without spreading. The fibre " +
    "has a dispersion of −1 ps²/km and a nonlinear coefficient of 1.5 /(W km). The case is from Tsang and Psaltis (Opt. Lett. 28, " +
    "1873, 2003).",
  inputs: { pulseWidth: 176.27, peakPower: 67, beta2: -1, gamma: 1.5, distance: 100 },
  results: ["fundamentalPower", "solitonOrder", "dispersionLength"],
  steps(c) {
    const L = c.inputs.distance as number;
    return [
      `Without nonlinearity the pulse would begin to spread after T₀²/|β₂| = ${c.output("dispersionLength")}. The fibre is ` +
        `${c.value(L / c.out("dispersionLength"), "", 2)} times longer.`,
      `Self-phase modulation cancels the dispersion at a peak power of |β₂|/(γT₀²) = ${c.output("fundamentalPower")}.`,
      `At 67 W the soliton order is ${c.output("solitonOrder")}, so the pulse keeps its shape.`,
      "The power rises as 1/T₀²: a pulse half as long needs four times as much. Fibre loss is not part of the model.",
    ];
  },
  check(c) {
    return {
      text:
        `The paper prints 67 W; the page gives ${c.output("fundamentalPower")}. At that power the nonlinear length, ` +
        `${c.output("nonlinearLength")}, matches the dispersion length: the two effects build up equally fast and cancel.`,
      pass: Math.abs(c.out("fundamentalPower") - 67) < 0.5 && Math.abs(c.out("nonlinearLength") / c.out("dispersionLength") - 1) < 0.01,
    };
  },
});
