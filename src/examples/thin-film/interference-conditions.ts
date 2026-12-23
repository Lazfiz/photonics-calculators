import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/interference-conditions",
  title: "Why a 300 nm oxide makes a silicon wafer violet",
  scenario:
    "Silicon wafers with 300 nm of thermal oxide are a common base for thin flakes of graphene, because the oxide makes them easier to see. " +
    "The oxide has an index of 1.46 and the silicon 3.88. Which colours does the wafer reflect, and which not?",
  inputs: { nFilm: 1.46, thickness: 300, nSubstrate: 3.88 },
  results: ["opd", "phase", "constructive", "destructive"],
  steps(c) {
    return [
      `Light reflected at the silicon travels 2nd = ${c.output("opd")} farther than light reflected at the oxide surface.`,
      `Both reflections flip the wave, since the index rises both times. The flips cancel, and the net phase shift is ${c.output("phase")}.`,
      `The two add up where a whole number of waves fits: at ${c.output("constructive")} and at half of that, ${c.value(c.out("constructive") / 2, "nm")}, which is violet.`,
      `They oppose each other at ${c.output("destructive")} and a third of that, ${c.value(c.out("destructive") / 3, "nm")}. With yellow missing and violet strong, the wafer looks violet.`,
    ];
  },
  check(c) {
    const quarters = (4 * 1.46 * 300) / 584;
    const at = (lambda: number) => 100 * stackReflectance([[1.46, quarters]], 3.88, 584 / lambda);
    const bare = 100 * ((3.88 - 1) / (3.88 + 1)) ** 2;
    return {
      text:
        `Worked out in full, the wafer reflects ${c.value(at(438), "%")} at 438 nm and ${c.value(at(584), "%")} at 584 nm. Bare silicon with the same index would reflect ` +
        `${c.value(bare, "%")} at both.`,
      pass: Math.abs(at(438) - bare) < 1e-6 && at(584) < 0.4 * bare && Math.abs(c.out("destructive") / 3 - 584) < 1e-6,
    };
  },
});
