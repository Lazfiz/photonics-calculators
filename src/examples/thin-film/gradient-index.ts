import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/gradient-index",
  title: "Moth-eye surface on glass",
  scenario:
    "A lens of crown glass gets a moth-eye structure: tapered pillars 300 nm high and finer than the wavelength. The light sees an index that rises evenly " +
    "from 1.1 at the tips to 1.52 in the glass. How much is reflected at 550 nm?",
  inputs: { profile: "linear", nSub: 1.52, nSurface: 1.1, thickness: 300, designWl: 550 },
  results: [["reflectance", 2], ["transmittance", 4]],
  steps(c) {
    const bare = 100 * (0.52 / 2.52) ** 2;
    return [
      `Bare glass reflects ${c.value(bare, "%")} per surface. With the structure it is ${c.output("reflectance", 2)}, about ${c.value(bare / c.out("reflectance"), "times", 2)} less.`,
      "There is no longer a sharp boundary. Each depth reflects a little, and the parts arrive with different phases and mostly cancel.",
      `The step from air to the tips remains and reflects ${c.value(100 * (0.1 / 2.1) ** 2, "%")} on its own. Sharper tips lower it.`,
      `A single layer of magnesium fluoride (index 1.38) would leave ${c.value(100 * ((1.38 ** 2 - 1.52) / (1.38 ** 2 + 1.52)) ** 2, "%")}. The graded surface keeps its low value over a wide band and at steep angles, but it can't be wiped clean.`,
    ];
  },
  check(c) {
    // Weak-reflection sum: the front step plus every small index step, each with its own phase.
    const N = 2000, d = 300, k = (2 * Math.PI) / 550;
    let re = (1 - 1.1) / 2.1, im = 0, phase = 0;
    for (let i = 0; i < N; i++) {
      const n = 1.1 + (0.42 * (i + 0.5)) / N;
      phase += (2 * k * n * d) / N;
      const r = -(0.42 / N) / (2 * n);
      re += r * Math.cos(phase);
      im += r * Math.sin(phase);
    }
    const sum = 100 * (re * re + im * im);
    return {
      text:
        `Adding the front step and 2000 thin slices, each with its small reflection and its phase and without multiple reflections, gives ${c.value(sum, "%", 2)}. ` +
        "At such low values the neglected multiple reflections hardly matter.",
      pass: Math.abs(sum / c.out("reflectance") - 1) < 0.03,
    };
  },
});
