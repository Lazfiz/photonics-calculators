import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/retarder",
  title: "Quarter-wave plate set 5° off",
  scenario:
    "A quarter-wave plate should turn linear light into circular light. For that the polarization must lie at 45° to the fast axis, but the mount stands at 40°. " +
    "How far from circular is the result?",
  inputs: { inputPolDeg: 40 },
  results: ["S1", "S3", "chi"],
  steps(c) {
    const share = 50 * (1 + Math.abs(c.out("S1")));
    return [
      `The plate delays one half of the light by a quarter wave. The circular part of the result is |S₃| = ${c.value(Math.abs(c.out("S3")), "")}, close to 1.`,
      `The ellipticity angle is ${c.output("chi")} instead of 45° in size. The minus sign stands for left-handed light.`,
      `A linear polarizer turned in the beam shows the error: it passes between ${c.value(100 - share, "%")} and ${c.value(share, "%")}. Circular light would give 50 % at every angle.`,
      "The mount is therefore set by turning the plate until the power behind a rotating polarizer stays constant. An error in the retardance itself leaves a ripple that no angle removes.",
    ];
  },
  check(c) {
    const long = Math.cos((40 * Math.PI) / 180), short = Math.sin((40 * Math.PI) / 180);
    return {
      text:
        `The two halves have amplitudes of cos 40° = ${c.value(long, "")} and sin 40° = ${c.value(short, "")}. A quarter wave apart, they are the axes of the ellipse, ` +
        `and their squares, ${c.value(100 * long ** 2, "%")} and ${c.value(100 * short ** 2, "%")}, are the largest and the smallest power.`,
      pass: Math.abs(long ** 2 - short ** 2 - c.out("S1")) < 1e-9 && Math.abs((Math.atan(short / long) * 180) / Math.PI + c.out("chi")) < 1e-6,
    };
  },
});
