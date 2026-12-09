import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/single-ar",
  title: "MgF₂ coating on an N-BK7 window for a HeNe laser",
  scenario:
    "An uncoated N-BK7 window (n = 1.515) in a 633 nm HeNe beam loses about 4 % at each face. A single quarter-wave " +
    "layer of MgF₂ (n = 1.38), the usual durable choice, goes on both faces.",
  inputs: { nIncident: 1, nFilm: 1.38, nSubstrate: 1.515, designWavelength: 633, angle: 0 },
  results: ["quarterWaveThickness", "reflectance", "optimalNFilm"],
  steps(c) {
    return [
      `A quarter-wave layer is λ₀ / (4 n₁) = ${c.input("designWavelength")} / (4 × ${c.input("nFilm")}) = ` +
        `${c.output("quarterWaveThickness")} thick at normal incidence.`,
      `Its two reflections then return half a wave apart and partly cancel, leaving ` +
        `R = ((n₀ n_s − n₁²) / (n₀ n_s + n₁²))² = ${c.output("reflectance")} per face.`,
      `They would cancel completely for n₁ = √(n₀ n_s) = ${c.output("optimalNFilm")}. No durable coating material ` +
        "is that low, which is why MgF₂ leaves about 1 % and two-layer designs exist.",
    ];
  },
  check(c) {
    const n0 = c.inputs.nIncident as number;
    const ns = c.inputs.nSubstrate as number;
    const n1 = c.inputs.nFilm as number;
    const bare = 100 * ((ns - n0) / (ns + n0)) ** 2;
    const formula = 100 * ((n0 * ns - n1 * n1) / (n0 * ns + n1 * n1)) ** 2;
    return {
      text:
        `Bare N-BK7 reflects ((n_s − 1)/(n_s + 1))² = ${c.value(bare, "%")} per face; the coating should bring that ` +
        `down to about a third, and the quarter-wave formula and the page's thin-film calculation agree on ` +
        `${c.value(formula, "%")}.`,
      pass: c.out("reflectance") < bare / 2 && Math.abs(formula - c.out("reflectance")) < 1e-6,
    };
  },
});
