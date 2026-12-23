import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/optical-waveguide",
  title: "Silicon layer of 220 nm at 1550 nm",
  scenario:
    "Silicon photonic chips use a silicon layer 220 nm thick between layers of glass. The indices at 1550 nm are 3.476 and 1.444. " +
    "Does the layer guide a single mode, and how much of the light runs in the silicon?",
  inputs: { nCore: 3.476, nClad: 1.444, coreWidth: 0.22 },
  results: [["modes", 1], "neffTE0", "neffTM0", "confinementTE0", "singleModeThickness"],
  steps(c) {
    return [
      `One mode per polarization fits as long as the layer is thinner than λ/(2NA) = ${c.value(c.out("singleModeThickness") * 1000, "nm")}. At 220 nm it is.`,
      `The TE mode has an effective index of ${c.output("neffTE0")} and keeps ${c.output("confinementTE0")} of its power in the silicon.`,
      `The TM mode has only ${c.output("neffTM0")}. The two polarizations travel at different speeds, so chips are normally built for TE alone.`,
      "These figures are for a wide layer. A wire 450 to 500 nm wide confines the light sideways too, and its effective index is lower.",
    ];
  },
  check(c) {
    const n = c.out("neffTE0");
    const k = (2 * Math.PI) / 1.55;
    const inside = k * Math.sqrt(3.476 ** 2 - n ** 2);
    const outside = k * Math.sqrt(n ** 2 - 1.444 ** 2);
    const thickness = (2 * Math.atan(outside / inside)) / inside;
    return {
      text:
        `The mode must repeat itself after bouncing between the two faces. For an index of ${c.value(n, "")} this needs a layer of 2 arctan(γ/κ)/κ = ${c.value(thickness * 1000, "nm")}, ` +
        "the thickness that was put in.",
      pass: Math.abs(thickness / 0.22 - 1) < 1e-4 && c.out("singleModeThickness") > 0.22,
    };
  },
});
