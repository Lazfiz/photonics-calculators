import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/exposure-duration",
  title: "Is a blink fast enough for a 5 mW red laser?",
  scenario:
    "An alignment laser emits 5 mW at 633 nm in a 3 mm beam. A person who looks into it blinks or turns away within about 0.25 s. " +
    "Is that soon enough?",
  inputs: { wavelength: 633, power: 5 },
  results: ["maxTime", "irradiance", "limit"],
  steps(c) {
    return [
      `All of the beam fits through the 7 mm pupil. Averaged over it, the irradiance is ${c.output("irradiance")}.`,
      `The limit is reached after ${c.value(c.out("maxTime") * 1000, "ms", 2)}, at ${c.output("limit")}.`,
      `A blink takes ${c.value(0.25 / c.out("maxTime"), "", 2)} times as long. It does not protect against this beam.`,
      "Blinking is the basis of Class 2, which ends at 1 mW. The time found here is a limit for one accidental exposure of a healthy eye, not a working time: a person who has taken eye drops, " +
        "stares on purpose or uses binoculars is not covered.",
    ];
  },
  check(c) {
    const E = 0.005 / (Math.PI * 0.0035 ** 2);
    const t = (18 / E) ** 4;
    const blink = (18 * 0.25 ** 0.75 / 0.25) * Math.PI * 0.0035 ** 2 * 1000;
    return {
      text:
        `The limit of ICNIRP 2013 is 18 t^0.75 J/m². Setting it equal to ${c.value(E, "W/m²")} × t gives t = (18/${c.value(E, "")})⁴ = ${c.value(t * 1000, "ms", 2)}. ` +
        `For 0.25 s it allows ${c.value(blink, "mW")} through the pupil, the origin of the 1 mW of Class 2.`,
      pass: Math.abs(t / c.out("maxTime") - 1) < 0.01 && Math.abs(blink - 0.98) < 0.01,
    };
  },
});
