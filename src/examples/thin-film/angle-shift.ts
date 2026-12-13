import { defineExample } from "../types";

const DEG = Math.PI / 180;

export default defineExample({
  href: "/thin-film/angle-shift",
  title: "Tilting a 532 nm filter by 10°",
  scenario:
    "A 532 nm laser-line filter with an effective index of 2.05 is tilted by 10° to keep its reflection out of the " +
    "laser. How far does its passband move?",
  inputs: { nFilm: 2.05, designWl: 532, angle: 10 },
  results: ["effectiveWavelength", "blueShift"],
  steps(c) {
    return [
      "Inside the film the light travels at θ_film, where sin θ_film = sin 10°/2.05. The phase thickness of each " +
        "layer scales with cos θ_film.",
      `So every feature of the filter moves to shorter wavelength, λ₀ cos θ_film = ${c.output("effectiveWavelength")}.`,
      `That is a blue shift of ${c.output("blueShift")}, more than the width of a 1 nm laser-line filter. Such ` +
        "filters are specified at the angle they will be used at, and the shift grows roughly with the square of the angle.",
    ];
  },
  check(c) {
    const n = c.inputs.nFilm as number;
    const theta = (c.inputs.angle as number) * DEG;
    const lambda = (c.inputs.designWl as number) * Math.cos(Math.asin(Math.sin(theta) / n));
    return {
      text: `cos(asin(sin 10°/2.05)) = ${c.value(lambda / 532, "", 6)}, and 532 nm × that = ${c.value(lambda, "nm", 6)}.`,
      pass: Math.abs(lambda / c.out("effectiveWavelength") - 1) < 1e-9,
    };
  },
});
