import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-optic-sensor",
  title: "A fibre sensor on a bridge",
  scenario:
    "A Bragg grating sensor for 1550 nm is glued to a steel beam of a bridge. A truck stretches the beam by 500 µε. At the same time it is 15 °C warmer than when the sensor was set to zero. " +
    "What does the sensor show?",
  inputs: { sensor: "fbg", wavelength: 1550, strain: 500, tempChange: 15 },
  results: ["fbgStrainSens", "fbgTempSens", "fbgTotal", "fbgShifted"],
  steps(c) {
    const s = 500 * c.out("fbgStrainSens"), t = 15 * c.out("fbgTempSens");
    return [
      `Stretching shifts the reflected wavelength by ${c.output("fbgStrainSens")}, so the truck causes ${c.value(s, "pm")}.`,
      `Warmth shifts it too, by ${c.output("fbgTempSens")}. That adds ${c.value(t, "pm")}.`,
      `The sensor shows ${c.output("fbgTotal")} in total. Read as strain alone, that would be ${c.value(c.out("fbgTotal") / c.out("fbgStrainSens"), "µε")}, ${c.value((100 * t) / s, "%", 2)} too much.`,
      "A second, loose grating beside it feels only the temperature, and its shift can be subtracted. The steel also expands in the warmth and pulls on the glued fibre. This is not included, because the calculation is for a free fibre.",
    ];
  },
  check(c) {
    const s = 1.2 * 500, t = 10 * 15;
    return {
      text: `Rules of thumb for 1550 nm are 1.2 pm/µε and 10 pm/K. They give ${c.value(s, "pm")} + ${c.value(t, "pm")} = ${c.value(s + t, "pm")}.`,
      pass: Math.abs((s + t) / c.out("fbgTotal") - 1) < 0.05,
    };
  },
});
