import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/conc-mirror",
  title: "Concave mirrors of a half-metre monochromator",
  scenario:
    "A monochromator uses two concave mirrors with 1 m radius of curvature and 100 mm diameter. The slits are 50 µm wide and 10 mm tall. " +
    "Its grating has 1200 lines/mm and stands at 20°, which selects 570 nm. What resolution do the slits allow?",
  inputs: { radius: 1000, mirrorDiam: 100, slitHeight: 10, littrowAngle: 20 },
  results: ["focalLength", "etendue", "resolvingPower"],
  steps(c) {
    return [
      `A concave mirror focuses at half its radius, ${c.output("focalLength")}. With 100 mm of diameter the instrument works at f/5.`,
      `Seen from the mirror the slit is 0.1 mrad wide. The grating at 20° turns that into a resolving power of 2f tan θ/w = ${c.output("resolvingPower")}.`,
      `At 570 nm this is ${c.value(570 / c.out("resolvingPower"), "nm", 2)}, enough to split the yellow sodium lines, 0.6 nm apart.`,
      `The slit and mirror accept ${c.output("etendue")}. Half the slit width doubles the resolving power and halves the light, until diffraction and mirror errors take over.`,
    ];
  },
  check(c) {
    const spacing = 1e6 / 1200;
    const lambda = 2 * spacing * Math.sin((20 * Math.PI) / 180);
    const width = spacing * Math.cos((20 * Math.PI) / 180) * (0.05 / 500);
    const cone = 0.05 * 10 * Math.PI * 0.1 ** 2;
    return {
      text:
        `The grating equation 2d sin θ gives ${c.value(lambda, "nm")}, and the slit covers d cos θ · w/f = ${c.value(width, "nm")} of spectrum; the ratio is ${c.value(lambda / width, "")}. ` +
        `A cone of f/5 on a 0.5 mm² slit accepts ${c.value(cone, "mm²·sr")}, within 1 % of the exact value.`,
      pass: Math.abs(lambda / width / c.out("resolvingPower") - 1) < 1e-6 && Math.abs(cone / c.out("etendue") - 1) < 0.01,
    };
  },
});
