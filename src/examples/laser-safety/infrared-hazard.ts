import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/infrared-hazard",
  title: "Stray beam of a CO₂ laser",
  scenario:
    "A lens in a CO₂ laser cutter reflects 0.1 W out of the beam path, as a 3 mm wide beam at 10.6 µm. It is invisible. " +
    "How does it compare with the exposure limit for 10 s?",
  inputs: { wavelength: 10600, power: 0.1, beamDiameter: 3, exposureTime: 10 },
  results: ["maxPower", "powerRatio", "aperture"],
  steps(c) {
    return [
      "At 10.6 µm the light does not reach the retina. The cornea and the skin absorb it within a fraction of a millimetre, so the hazard is a burn on the surface.",
      `The limit for 10 s allows ${c.value(1000 * c.out("maxPower"), "mW")} in this beam, averaged over a circle of ${c.output("aperture")}.`,
      `The stray beam is ${c.output("powerRatio")} times over it. It must be caught inside the housing.`,
      "The number covers this one beam and an exposure of 10 s. It says nothing about the direct beam, about other reflections or about the fumes. A clear polycarbonate panel blocks 10.6 µm at low power, but whether it withstands the direct beam is a question for the maker.",
    ];
  },
  check(c) {
    const area = Math.PI * 1.75e-3 ** 2;
    const share = 1 - Math.exp(-2 * (1.75 / 1.5) ** 2);
    const limit = (1000 * area) / share;
    return {
      text:
        `For long exposures the limit beyond 1.4 µm is the familiar 0.1 W/cm². Over a circle of 3.5 mm that is ${c.value(1e6 * area, "mW")}. ` +
        `The circle catches ${c.value(100 * share, "%")} of a 3 mm beam, so the beam itself may carry ${c.value(1000 * limit, "mW")}.`,
      pass: Math.abs(limit / c.out("maxPower") - 1) < 1e-3,
    };
  },
});
