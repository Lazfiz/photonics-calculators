import { defineExample } from "../types";
import { c as c0 } from "../../physics/constants";

export default defineExample({
  href: "/free-space-comms/point-ahead",
  title: "Aiming ahead of a geostationary satellite",
  scenario:
    "A ground station sends a 1064 nm beam to a geostationary satellite 38 000 km away. The satellite moves at 3.07 km/s and the " +
    "station, turning with the Earth, at up to 0.46 km/s, which leaves 2.61 km/s across the line of sight. The transmitter is 13.5 cm wide.",
  inputs: { range: 38000, relVelocity: 2.61, wavelength: 1064, txAperture: 13.5 },
  results: ["pointAhead", "airyHalfAngle", "ratio", "missDistance"],
  steps(c) {
    return [
      `Light takes ${c.output("lightTime")} to the satellite. What the station sees is that old, and its answer needs as long again.`,
      `The beam has to lead by 2v/c = ${c.output("pointAhead")}.`,
      `The first dark ring of the beam lies ${c.output("airyHalfAngle")} off its axis. Aimed at the satellite as seen, its centre would miss ` +
        `by ${c.output("missDistance")}, ${c.output("ratio")} beam half-widths.`,
      "The transmitter therefore needs its own steering mirror, separate from the receiving path.",
    ];
  },
  check(c) {
    const seconds = (2 * (c.inputs.range as number) * 1e3) / c0;
    const moved = seconds * (c.inputs.relVelocity as number) * 1e3;
    return {
      text:
        `During the round trip of ${c.value(seconds, "s")} the satellite moves ${c.value(moved, "m")} relative to the station. Seen from ` +
        `38 000 km that is ${c.value((moved / ((c.inputs.range as number) * 1e3)) * 1e6, "µrad")}.`,
      pass: Math.abs(moved / c.out("missDistance") - 1) < 1e-6,
    };
  },
});
