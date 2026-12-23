import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/spatial-filter",
  title: "Pinhole for cleaning a green beam",
  scenario:
    "A 532 nm beam, 2 mm across, has dust rings on it. A 10× objective with a focal length of 16 mm focuses it through a pinhole, " +
    "and a 100 mm lens collimates it again. Pinholes of 5, 10 and 15 µm are in the drawer.",
  inputs: { wavelength: 532, inputBeamDiam: 2000, focalLength: 16, m2: 1, pinhole: 10, f2: 100 },
  results: ["focalSpotDiameter", "recommendedPinhole", "transmission", "outputDiameter"],
  steps(c) {
    const w = c.out("focalSpotDiameter") / 2;
    return [
      `The beam focuses to a spot of 4λf/(πD) = ${c.output("focalSpotDiameter")}.`,
      `A pinhole 1.5 times as wide, ${c.output("recommendedPinhole")}, blocks the rings and spares the beam. The 10 µm one is the next size up.`,
      `It passes ${c.output("transmission")} of a clean beam. The 5 µm one would pass ${c.value(100 * (1 - Math.exp(-2 * (2.5 / w) ** 2)), "%")} ` +
        "and add diffraction rings of its own.",
      `Structure finer than ${c.value(c.out("cutoffPeriod") / 1000, "mm")} across the beam is removed. Coarser errors stay.`,
      `After the second lens the beam is ${c.output("outputDiameter")} across.`,
    ];
  },
  check(c) {
    const angle = (0.532 / (Math.PI * (c.out("focalSpotDiameter") / 2))) * 1e3;
    const out = (2 * angle * 100) / 1e3;
    return {
      text:
        `The spot spreads with a half-angle of λ/(πw) = ${c.value(angle, "mrad")}. Over 100 mm that makes a beam ${c.value(out, "mm")} across, ` +
        "the input times the ratio of the focal lengths.",
      pass: Math.abs(out / c.out("outputDiameter") - 1) < 1e-3 && Math.abs(c.out("outputDiameter") / (2 * (100 / 16)) - 1) < 1e-3,
    };
  },
});
