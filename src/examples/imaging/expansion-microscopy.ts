import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/expansion-microscopy",
  title: "Swelling a sample 4.5 times to see more",
  scenario:
    "Labelled cells are embedded in a gel that swells 4.5 times in water. The microscope resolves 220 nm. The antibodies used as labels are 10 nm large and carry the dye on a 15 nm linker. " +
    "What resolution does the swollen sample give?",
  inputs: { labelling: "pre", magnification: 4.5, originalRes: 220, probeSize: 10, labelLinkerLen: 15 },
  results: ["opticalTerm", "labelTerm", "effective", "effectiveOther", "volumeFactor"],
  steps(c) {
    return [
      `Everything moves 4.5 times apart, so 220 nm on the microscope is ${c.output("opticalTerm")} in the original cell.`,
      `The label sits about ${c.output("labelTerm")} beside its target. It was attached before the swelling, and this error swells with the sample.`,
      `Together that makes ${c.output("effective")}. Labels added after the swelling would give ${c.output("effectiveOther")}.`,
      `The volume to image grows ${c.value(c.out("volumeFactor"), "times")}, and the dye is thinned out just as much. Light-sheet microscopes are popular for this reason.`,
    ];
  },
  check(c) {
    const total = Math.sqrt((220 / 4.5) ** 2 + 10 ** 2 + 15 ** 2);
    return {
      text:
        `(220/4.5)² + 10² + 15² = ${c.value(total ** 2, "nm²", 4)}, and the root is ${c.value(total, "nm")}. The label takes part with ${c.value((100 * (10 ** 2 + 15 ** 2)) / total ** 2, "%", 2)} of the square; ` +
        `at tenfold swelling it would be ${c.value((100 * 325) / (22 ** 2 + 325), "%", 2)}, and the label would matter nearly as much as the optics.`,
      pass: Math.abs(total / c.out("effective") - 1) < 1e-6 && Math.abs(4.5 ** 3 / c.out("volumeFactor") - 1) < 1e-9,
    };
  },
});
