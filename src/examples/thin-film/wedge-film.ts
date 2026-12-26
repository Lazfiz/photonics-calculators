import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/wedge-film",
  title: "Stripes in an uneven layer of photoresist",
  scenario:
    "A layer of photoresist (n = 1.62) on glass shows straight stripes under a yellow sodium lamp. They are about 2 mm apart. The layer seems to get thicker towards one side. " +
    "Does a tilt of 0.005° explain this?",
  inputs: { nFilm: 1.62, nSub: 1.52, designWl: 589, wedgeAngleDeg: 0.005 },
  results: ["fringeSpacing"],
  steps(c) {
    const step = 589 / (2 * 1.62);
    return [
      `From one dark stripe to the next, the layer grows by half a wavelength in the resist, λ/(2n) = ${c.value(step, "nm")}.`,
      `At 0.005° this takes ${c.output("fringeSpacing")}. That fits the stripes seen.`,
      `Over a sample 50 mm wide there would be ${c.value(50 / c.out("fringeSpacing"), "", 2)} stripes. The thickness then differs by ${c.value((50 / c.out("fringeSpacing")) * step / 1e3, "µm", 2)} from side to side, too much for fine structures.`,
      "Counting stripes gives the difference in thickness, not the thickness itself. It also doesn't say which side is thicker. The colours in white light help with that.",
    ];
  },
  check(c) {
    const rise = 1e6 * Math.tan((0.005 * Math.PI) / 180);
    return {
      text: `A slope of 0.005° rises by ${c.value(rise, "nm")} per millimetre. A stripe needs ${c.value(589 / 3.24, "nm")}, so one appears every ${c.value(589 / 3.24 / rise, "mm")}.`,
      pass: Math.abs(589 / 3.24 / rise / c.out("fringeSpacing") - 1) < 1e-6,
    };
  },
});
