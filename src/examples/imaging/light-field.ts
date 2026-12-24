import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/light-field",
  title: "Microlens array behind a 40×/0.95 objective",
  scenario:
    "A microscope with a 40×/0.95 objective records light fields at 535 nm. An array of 125 µm microlenses sits in the image plane. The case is that of Levoy et al. (ACM Trans. Graph. 25, 924, 2006); the 5 µm pixels are chosen here. " +
    "How much lateral resolution is given up, and what is gained in depth?",
  inputs: { na: 0.95, magnification: 40, n: 1, pixelSize: 5, microlensPitch: 125, wavelength: 535 },
  results: ["lateralSample", "nu", "dofConventional", "dofRefocused", "dofView", "lensletFNumber"],
  steps(c) {
    return [
      `Each microlens becomes one pixel of the final image, ${c.output("lateralSample")} wide on the sample. The objective alone would resolve ${c.value(c.out("sparrowImage") / 40, "µm", 2)}.`,
      `In return each microlens separates ${c.value(c.out("nu"), "directions")} across.`,
      `One view shows ${c.output("dofView")} of depth at once, and refocusing makes slices of ${c.output("dofRefocused")}. The bare objective is sharp over ${c.output("dofConventional")} only.`,
      `The microlenses should have an f-number of ${c.output("lensletFNumber")}. Faster ones leave pixels unused, slower ones let the images overlap.`,
    ];
  },
  check(c) {
    const spot = (0.47 * 0.535 * 40) / 0.95;
    return {
      text:
        `The paper prints 11.81 directions, 0.59 µm for the objective, 4.09 µm per slice and 41.91 µm per view. By hand, the finest spot in the image is 0.47λM/NA = ${c.value(spot, "µm")}, and 125 µm hold ${c.value(125 / spot, "")} of them.`,
      pass: Math.abs(125 / spot / c.out("nu") - 1) < 1e-3 && Math.abs(c.out("nu") / 11.81 - 1) < 0.003 && Math.abs(c.out("dofRefocused") / 4.09 - 1) < 0.003 && Math.abs(c.out("dofView") / 41.91 - 1) < 0.003,
    };
  },
});
