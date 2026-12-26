import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/scanning-mpe",
  title: "A line scanner that gets stuck",
  scenario:
    "A line scanner sweeps a 1 mW red beam (650 nm) over 40°, back and forth 100 times per second. An eye is 20 cm away. The limit is taken for 0.25 s, the time until a person blinks. " +
    "How much does the motion help, and what happens if the mirror stops?",
  inputs: { wavelength: 650, power: 1, beamDiam: 1, workingDistance: 20, scanAngle: 40, scanRate: 100 },
  results: ["maxPowerScanned", "maxPowerStationary", "scanningGain", "stopTime"],
  steps(c) {
    return [
      `The beam crosses the pupil in ${c.output("passDuration")}. In the middle of the line up to ${c.output("maxPowerScanned")} would stay within the limit, and the 1 mW use ${c.value(100 * c.out("powerOverMax"), "%")} of it.`,
      `If the mirror stops, all the light goes into the eye. Then only ${c.output("maxPowerStationary")} are allowed. The scan makes a difference of ${c.output("scanningGain")} times.`,
      `The stopped 1 mW beam reaches the limit after ${c.output("stopTime")}. The electronics have to notice a stuck mirror and switch the laser off before that.`,
      "The ends of the line are not covered. The mirror turns round there and the beam slows down, so the exposure can be higher than in the middle. This has to be measured, or the ends have to be masked.",
    ];
  },
  check(c) {
    const area = (Math.PI / 4) * 7e-3 ** 2;
    const pass = 7e-3 / 0.2 / (((40 * Math.PI) / 180) * 2 * 100);
    const P = (18 * pass ** 0.75 * area) / pass;
    return {
      text:
        `At 200 sweeps per second and 20 cm the beam needs about ${c.value(pass * 1e6, "µs")} for a 7 mm pupil. For one pass the limit is 18 t^0.75 J/m², which through the pupil makes ${c.value(P * 1e3, "mW")}. ` +
        `For 0.25 s at rest the same rule gives ${c.value(((18 * 0.25 ** 0.75 * area) / 0.25) * 1e3, "mW")}.`,
      pass: Math.abs((P * 1e3) / c.out("maxPowerScanned") - 1) < 0.02 && Math.abs(((18 * 0.25 ** 0.75 * area) / 0.25) * 1e3 / c.out("maxPowerStationary") - 1) < 1e-3,
    };
  },
});
