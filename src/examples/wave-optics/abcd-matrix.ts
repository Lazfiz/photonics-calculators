import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/abcd-matrix",
  title: "Tracing a collimated ray to the focus of a 100 mm lens",
  scenario:
    "A collimated beam enters a thin lens of f = 100 mm. A ray 2 mm above the axis, parallel to it, is traced to a " +
    "plane 100 mm behind the lens with ray transfer matrices.",
  inputs: { elements: "f100_d100", inputHeight: 2, inputAngle: 0 },
  results: ["A", "B", "C", "D", "outputHeight", "outputAngle"],
  steps(c) {
    return [
      "The system is the lens followed by free space: M = [1 100; 0 1] × [1 0; −1/f 1].",
      `The product has A = ${c.output("A")}, B = ${c.output("B")}, C = ${c.output("C")} and D = ${c.output("D")}. ` +
        `Its determinant is ${c.output("determinant")}, as it must be between two planes in air.`,
      `The ray leaves at height A y + B θ = ${c.output("outputHeight")} and angle C y + D θ = ${c.output("outputAngle")}: ` +
        "it crosses the axis exactly at the focus. A = 0 marks the plane where every parallel ray meets.",
    ];
  },
  check(c) {
    const f = 100, d = 100;
    const A = 1 - d / f, C = -1 / f;
    const y = c.inputs.inputHeight as number;
    return {
      text:
        `[1 d; 0 1][1 0; −1/f 1] = [1 − d/f, d; −1/f, 1] = [${c.value(A, "", 1)}, 100 mm; ${c.value(C, "mm⁻¹", 1)}, 1]. ` +
        `The angle is −y/f = ${c.value(-y / f * 1000, "mrad")}.`,
      pass: Math.abs(A - c.out("A")) < 1e-12 && Math.abs(C - c.out("C")) < 1e-12 && Math.abs((-y / f) * 1000 - c.out("outputAngle")) < 1e-9 &&
        Math.abs(c.out("outputHeight")) < 1e-12,
    };
  },
});
