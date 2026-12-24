import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/optical-path-length",
  title: "Glass window in one arm of a pump–probe setup",
  scenario:
    "Pump and probe pulses at 800 nm reach a sample at the same moment. Then a 1 cm window of N-SF11 is put into the probe beam. " +
    "How far must the delay stage in the pump beam move to bring them together again?",
  inputs: { material: "N-SF11", physicalLength: 1, wavelength: 800 },
  results: [["n", 4], ["ng", 4], "insertionGroupDelay", "opdInsertion"],
  steps(c) {
    return [
      `The pulses travel with the group index, ${c.output("ng", 4)}, not with the refractive index of ${c.output("n", 4)}.`,
      `Compared with the same distance in air, the window delays the probe by ${c.value(1000 * c.out("insertionGroupDelay"), "ps")}.`,
      `The pump needs the same delay. Light goes to the stage and back, so the stage moves by half the path, ${c.value((c.out("insertionGroupDelay") * 1e-9 * c0 * 1000) / 2, "mm")}.`,
      "The glass also stretches short pulses, since N-SF11 is strongly dispersive. Below about 100 fs a thin window of fused silica is the better choice.",
    ];
  },
  check(c) {
    const right = ((c.out("ng") - 1) * 10) / 2;
    const wrong = (c.out("opdInsertion") * 10) / 2;
    return {
      text:
        `(n_g − 1) × 10 mm is ${c.value(2 * right, "mm")}, and half of that ${c.value(right, "mm")}. With the refractive index the stage would stop at ${c.value(wrong, "mm")}, ` +
        `and the pulses would miss each other by ${c.value((2 * (right - wrong) * 1e-3) / c0 * 1e12, "ps")}.`,
      pass: Math.abs((c.out("insertionGroupDelay") * 1e-9 * c0 * 1000) / 2 / right - 1) < 1e-4 && right > wrong,
    };
  },
});
