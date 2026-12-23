import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/lidar-safety",
  title: "Rotating lidar that stops turning",
  scenario:
    "A lidar at 905 nm turns ten times a second and fires 200 000 pulses of 0.1 µJ per second through a 5 mm window. While it turns, the beam passes an eye in a moment. " +
    "How far does the hazard reach, and what if the motor stops?",
  inputs: { mode: "scanned", pulseEnergy: 0.1, beamDia: 5, scanRange: 1 },
  results: ["averagePower", "nohdScanned", "nohdStationary", "pulseOverMax"],
  steps(c) {
    return [
      `The average power is ${c.output("averagePower")}, in pulses that peak at ${c.output("peakPower")}.`,
      `While it turns, the beam exceeds the limit up to ${c.output("nohdScanned")} from the window. At 1 m each pulse is ${c.output("pulseOverMax")} times too strong.`,
      `If the motor stops, all pulses go in one direction, and the hazard reaches ${c.output("nohdStationary")}. The electronics must therefore switch the laser off when the rotation fails.`,
      "A sensor for public roads has to be Class 1, and this one exceeds the exposure limit at close range. Binoculars, and several sensors seen at once, are not covered by the result.",
    ];
  },
  check(c) {
    const d = Math.hypot(5, 3 * c.out("nohdStationary"));
    const pupil = 20 * (1 - Math.exp((-2 * 49) / d ** 2));
    const limit = 10 * 10 ** (0.002 * 205) * Math.PI * 0.0035 ** 2 * 1000;
    const crossing = 0.007 / (2 * Math.PI * 10);
    return {
      text:
        `For the stopped beam the average power counts. At the distance found, ${c.value(pupil, "mW")} enters a 7 mm pupil, and ICNIRP 2013 allows 10 C_A W/m², or ${c.value(limit, "mW")}, for 10 s. ` +
        `While turning, the beam crosses a pupil at 1 m in ${c.value(crossing * 1e6, "µs")}, only ${c.value(crossing * 2e5, "pulses", 2)} per turn.`,
      pass: Math.abs(pupil / limit - 1) < 0.01 && c.out("nohdScanned") < c.out("nohdStationary") && crossing * 2e5 < 30,
    };
  },
});
