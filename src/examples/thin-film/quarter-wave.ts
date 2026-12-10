import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/quarter-wave",
  title: "A silicon nitride AR layer on silicon at 1550 nm",
  scenario:
    "A silicon window for a 1550 nm sensor reflects about 30 % per surface when bare. A single quarter-wave layer of " +
    "silicon nitride (n ≈ 1.98) is proposed for each face, instead of silicon dioxide.",
  inputs: { nFilm: 1.98, nSub: 3.48, nInc: 1, designWl: 1550 },
  results: ["thickness", "optimalN", "designR"],
  steps(c) {
    return [
      `A quarter-wave layer has nd = λ/4, so d = ${c.input("designWl")}/(4 × ${c.input("nFilm")}) = ${c.output("thickness")}.`,
      `Its reflectance at the design wavelength is ((n₀ n_s − n²)/(n₀ n_s + n²))² = ${c.output("designR")}.`,
      `Zero reflectance would need n = √(n₀ n_s) = ${c.output("optimalN")}. Silicon nitride at 1.98 is close; silicon ` +
        `dioxide at 1.45 would leave ${c.value(((3.48 - 1.45 ** 2) / (3.48 + 1.45 ** 2)) ** 2, "", 3)}.`,
    ];
  },
  check(c) {
    const ns = c.inputs.nSub as number;
    const n = c.inputs.nFilm as number;
    const bare = ((ns - 1) / (ns + 1)) ** 2;
    const coated = ((ns - n * n) / (ns + n * n)) ** 2;
    return {
      text:
        `Bare silicon reflects ((${ns} − 1)/(${ns} + 1))² = ${c.value(bare, "", 3)}; the quarter-wave formula gives ` +
        `${c.value(coated, "", 3)} with the coating, ${c.value(bare / coated, "", 3)} times less.`,
      pass: Math.abs(coated / c.out("designR") - 1) < 1e-9 && coated < bare,
    };
  },
});
