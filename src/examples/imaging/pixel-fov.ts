import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/pixel-fov",
  title: "Field of a 50 cm space telescope",
  scenario:
    "The GALEX telescope has an aperture of 50 cm at f/6, a focal length of 3 m. Its detectors are 65 mm wide and are read out with 4096 " +
    "pixels (Proc. SPIE 5488, 2004). How much sky does one image cover?",
  inputs: { pixelSizeUm: 15.869, focalLengthMm: 3000, binning: 1, pixels: 4096 },
  results: ["fullField", "ifovArcsec", "ifovMicrorad"],
  steps(c) {
    return [
      "Each pixel is 65 mm/4096 wide, 15.9 µm.",
      `Seen through 3 m of focal length it covers p/f = ${c.output("ifovMicrorad")}, or ${c.output("ifovArcsec")}.`,
      `All 4096 together span ${c.output("fullField")}, more than twice the width of the full Moon.`,
      `Two pixels per detail means details of ${c.value(2 * c.out("ifovArcsec"), "″")} at best. If the optics blur more than that, larger ` +
        "pixels lose nothing.",
    ];
  },
  check(c) {
    const small = (c.out("ifovArcsec") * (c.inputs.pixels as number)) / 3600;
    return {
      text:
        `The paper prints 1.24°. The page gives ${c.output("fullField")}, and 4096 pixels of ${c.output("ifovArcsec")} side by side make ` +
        `${c.value(small, "°")}.`,
      pass: Math.abs(c.out("fullField") - 1.24) < 0.005 && Math.abs(small / c.out("fullField") - 1) < 1e-3,
    };
  },
});
