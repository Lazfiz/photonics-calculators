import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/strehl-ratio",
  title: "Strehl ratio of a lens with 40 nm RMS spherical aberration",
  scenario:
    "A Fizeau interferometer at 633 nm measures 40 nm RMS of spherical aberration on a lens that is to go into a " +
    "diffraction-limited system. The usual acceptance test is a Strehl ratio of 0.8 or more.",
  inputs: { wavelengthNm: 633, wfeNm: 40, input: "rms", mode: "spherical" },
  results: ["waves", "marechal", "exact", "lambda14"],
  steps(c) {
    return [
      `In waves the error is σ = 40/633 = ${c.output("waves")}.`,
      `The Maréchal approximation exp(−(2πσ/λ)²) gives a Strehl ratio of ${c.output("marechal")}.`,
      `The exact value for pure spherical aberration is ${c.output("exact")}: the approximation is good this close to 1.`,
      `The Maréchal criterion λ/14 is ${c.output("lambda14")} RMS, and a Strehl ratio of 0.8 is reached at ` +
        `${c.output("sigma08")}. The lens meets the λ/14 criterion with about 5 nm to spare.`,
    ];
  },
  check(c) {
    const sigma = (c.inputs.wfeNm as number) / (c.inputs.wavelengthNm as number);
    const s = Math.exp(-((2 * Math.PI * sigma) ** 2));
    return {
      text:
        `exp(−(2π × ${c.value(sigma, "", 4)})²) = ${c.value(s, "", 3)}, above 0.8, and the exact value is within ` +
        `${c.value(100 * Math.abs(c.out("exact") / s - 1), "%", 2)} of it.`,
      pass: Math.abs(s / c.out("marechal") - 1) < 1e-9 && s > 0.8 && c.out("exact") > 0.8 && Math.abs(c.out("exact") / s - 1) < 0.01,
    };
  },
});
