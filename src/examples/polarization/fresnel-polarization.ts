import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/fresnel-polarization",
  title: "Circular light from a glass block",
  scenario:
    "A Fresnel rhomb turns linear into circular polarization by reflecting the light twice inside a block of glass with an index of 1.51. The light hits the glass surface from inside at 54.6°. " +
    "Do two reflections give the quarter wave that is needed?",
  inputs: { n1: 1.51, n2: 1, thetaIDeg: 54.6 },
  results: ["Rs", "Rp", "rsPhase", "rpPhase", "delta"],
  steps(c) {
    return [
      `The critical angle is ${c.value((Math.asin(1 / 1.51) * 180) / Math.PI, "°")}. At 54.6° the light is totally reflected, and both polarizations come back with their full power.`,
      `They don't come back in step. One is shifted by ${c.output("rsPhase")}, the other by ${c.output("rpPhase")}, a difference of ${c.output("delta")}.`,
      `Two reflections make ${c.value(2 * c.out("delta"), "°")}, a quarter wave. Light that enters polarized at 45° leaves the block circular.`,
      "The index of glass changes little with colour, so the rhomb works over a wide range of wavelengths. A quarter-wave plate is right for one wavelength only.",
    ];
  },
  check(c) {
    const t = (54.6 * Math.PI) / 180;
    const delta = (2 * Math.atan((Math.cos(t) * Math.sqrt(Math.sin(t) ** 2 - 1 / 1.51 ** 2)) / Math.sin(t) ** 2) * 180) / Math.PI;
    return {
      text: `The textbook formula tan(δ/2) = cos θ √(sin²θ − 1/n²)/sin²θ gives δ = ${c.value(delta, "°")} for one reflection.`,
      pass: Math.abs(delta - c.out("delta")) < 1e-6,
    };
  },
});
