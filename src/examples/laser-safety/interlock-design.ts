import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/interlock-design",
  title: "Is a 120 ms interlock fast enough for a beam 15 cm behind the door?",
  scenario:
    "A machine holds a 100 W beam at 1070 nm, 8 mm wide, 15 cm behind an access door. Opening the door cuts the power, and the light is gone after " +
    "120 ms. The approach speed is 2 m/s, the value ISO 13855 uses for hands and arms.",
  inputs: { laserPower: 100000, wavelength: 1070, beamDiam: 8, shutterTime: 120, accessDistance: 15, approachSpeed: 2 },
  results: ["accessTime", "exposure", "minDistance", "withinLimit"],
  steps(c) {
    return [
      `At 2 m/s the beam is reached ${c.value(c.out("accessTime") * 1e3, "ms")} after the door opens. The light stays on for another ${c.value(c.out("exposure") * 1e3, "ms")}.`,
      `The beam exceeds the eye limit after ${c.value(c.out("tMax") * 1e9, "ns")}. No shutter is that fast, so the light has to be off before anyone gets there.`,
      `The interlock is too slow for this layout. It needs ${c.value(c.out("minDistance") * 100, "cm")} between door and beam, or a stop within ${c.value(c.out("latestStop") * 1e3, "ms")}.`,
      "This covers only the direct beam and the timing. Reflections can reach the door sooner, a tool held in the hand reaches farther, and the standard adds a further distance " +
        "for reaching past the guard. A real design needs the full standard and a risk assessment.",
    ];
  },
  check(c) {
    // Mean irradiance over the 7 mm pupil, and the 0.02 J/m² that ICNIRP 2013 allows for short exposures at 1070 nm.
    const E = (100 * (1 - Math.exp((-2 * 7 ** 2) / 8 ** 2))) / (Math.PI * 0.0035 ** 2);
    const walked = 2 * 0.12;
    return {
      text:
        `Over a 7 mm pupil the beam averages ${c.value(E, "W/m²")} and delivers the permitted 0.02 J/m² in ${c.value((0.02 / E) * 1e9, "ns")}. In 120 ms a hand covers ` +
        `${c.value(walked * 100, "cm")}, more than the 15 cm to the beam.`,
      pass: Math.abs(0.02 / E / c.out("tMax") - 1) < 1e-6 && Math.abs(walked - c.out("minDistance")) < 1e-6 && c.out("withinLimit") === 0,
    };
  },
});
