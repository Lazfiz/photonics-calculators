import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/image-distance",
  title: "A 75 mm lens at one-tenth magnification",
  scenario:
    "A machine-vision camera has to image a 110 mm wide part onto an 11 mm wide sensor, a magnification of −0.1. The lens has " +
    "a focal length of 75 mm. The frame designer needs the distances.",
  inputs: { solve: "mag", focalLengthMm: 75, mag: -0.1 },
  results: ["objectDistance", "imageDistance", "objectToImage"],
  steps(c) {
    return [
      `The part goes o = f(1 − 1/M) = ${c.output("objectDistance")} in front of the lens.`,
      `The sensor goes i = f(1 − M) = ${c.output("imageDistance")} behind it. That is ${c.output("newtonXPrime")} farther ` +
        "than for a distant object, which is the extension the focus ring or a spacer has to supply.",
      `From part to sensor the frame needs ${c.output("objectToImage")}, plus the gap between the principal planes of a thick ` +
        "lens.",
    ];
  },
  check(c) {
    const f = c.inputs.focalLengthMm as number;
    const product = c.out("newtonX") * c.out("newtonXPrime");
    const back = 1 / (1 / c.out("objectDistance") + 1 / c.out("imageDistance"));
    return {
      text:
        `Newton's form of the lens equation asks for x x′ = f². Here ${c.output("newtonX")} × ${c.output("newtonXPrime")} = ` +
        `${c.value(product, "mm²", 4)} = (75 mm)². The two distances also give back 1/(1/o + 1/i) = ${c.value(back, "mm")}.`,
      pass: Math.abs(product / (f * f) - 1) < 1e-9 && Math.abs(back / f - 1) < 1e-9,
    };
  },
});
