import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/degree-polarization",
  title: "Reading a polarimeter behind a fibre-coupled diode",
  scenario:
    "A polarimeter behind a fibre-coupled laser diode shows S₁ = 0.62, S₂ = 0.35 and S₃ = −0.10 for a total of 1. The light " +
    "has to go through a polarizer. With wave plates in front, how much can get through at best?",
  inputs: { s0: 1, s1: 0.62, s2: 0.35, s3: -0.1 },
  results: ["dop", "orientation", "ellipticityAngle", "unpolIntensity"],
  steps(c) {
    const best = c.out("polIntensity") + c.out("unpolIntensity") / 2;
    return [
      `The degree of polarization is √(S₁² + S₂² + S₃²)/S₀ = ${c.output("dop")}.`,
      `The polarized part is an ellipse turned by ${c.output("orientation")}, nearly linear, with an ellipticity angle of ${c.output("ellipticityAngle")}.`,
      `The other ${c.value(100 * c.out("unpolIntensity"), "%")} has no fixed polarization. No wave plate changes that, and a polarizer takes half of it.`,
      `With the polarized part made linear and aligned, at most ${c.value(100 * best, "%")} gets through.`,
    ];
  },
  check(c) {
    let max = 0, min = 2;
    for (let i = 0; i < 1800; i++) {
      const a = (i * Math.PI) / 900;
      const I = 0.5 * (1 + (c.inputs.s1 as number) * Math.cos(a) + (c.inputs.s2 as number) * Math.sin(a));
      max = Math.max(max, I);
      min = Math.min(min, I);
    }
    const linear = (max - min) / (max + min);
    const total = Math.hypot(linear, c.inputs.s3 as number) * 100;
    return {
      text:
        `Turning a polarizer in this light gives between ${c.value(100 * min, "%")} and ${c.value(100 * max, "%")}. The contrast, ` +
        `${c.value(linear, "")}, is the linear part. Together with S₃ it makes ${c.value(total, "%")} again.`,
      pass: Math.abs(total - c.out("dop")) < 0.01,
    };
  },
});
