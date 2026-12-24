import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/streak-camera",
  title: "Wider slit on a streak camera",
  scenario:
    "A streak camera sweeps 9.44 mm in 60 ps, and its data sheet promises better than 0.8 ps. A weak signal needs a wider entrance slit, 20 instead of 10 µm. " +
    "Does the camera still keep its promise?",
  inputs: { slitWidth: 20 },
  results: ["resolution", "slitTerm", "blurTerm", "pixelTerm", "timeWindow"],
  steps(c) {
    return [
      `The tube enlarges the slit 2.77 times. At this sweep its image alone lasts ${c.output("slitTerm")}.`,
      `The blur of the screen adds ${c.output("blurTerm")} and one pixel ${c.output("pixelTerm")}. The tube itself is taken as 0.5 ps.`,
      `Together they give ${c.output("resolution")}, still below 0.8 ps, with twice the light.`,
      `The window is ${c.output("timeWindow")}. A slower sweep shows more but makes every term except the tube longer.`,
    ];
  },
  check(c) {
    const speed = 9.44 / 60;
    const slit = (0.02 * 2.77) / speed;
    const box = Math.sqrt((8 * Math.LN2) / 12);
    const total = Math.hypot(0.5, c.out("blurTerm"), slit * box, c.out("pixelTerm") * box);
    return {
      text:
        `20 µm × 2.77 at ${c.value(speed, "mm/ps")} is ${c.value(slit, "ps")}. A slit counts as a Gaussian ${c.value(box, "")} times as wide; adding the squares gives ${c.value(total, "ps")}, ` +
        `within 1 % of the exact folding.`,
      pass: Math.abs(slit / c.out("slitTerm") - 1) < 1e-3 && Math.abs(total / c.out("resolution") - 1) < 0.01 && c.out("resolution") < 0.8,
    };
  },
});
