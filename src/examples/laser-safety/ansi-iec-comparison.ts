import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/ansi-iec-comparison",
  title: "Class 1 in the UV is not a limit for a whole day",
  scenario:
    "A 355 nm laser with a narrow beam is rated Class 1. Someone works next to it for a full shift of 30 000 s. " +
    "Does Class 1 mean that the eye could look into the beam all that time?",
  inputs: { wavelength: 355, exposureTime: 30000 },
  results: ["mpeRadiantExposure", "mpeEnergy", "aelEnergy", "aelOverMpe", "cwPower"],
  steps(c) {
    const t = c.out("mpeEnergy") / (c.out("cwPower") * 1e-3);
    return [
      `Damage by UV light adds up over the day. ICNIRP allows ${c.value(c.out("mpeRadiantExposure") / 1e3, "kJ/m²")} in total. Averaged over 3.5 mm that is ${c.value(c.out("mpeEnergy") * 1e3, "mJ")}.`,
      `Class 1 limits the power, here to ${c.value(c.out("cwPower") * 1e3, "µW")} through a 1 mm opening. Over 30 000 s that adds up to ${c.value(c.out("aelEnergy") * 1e3, "mJ")}.`,
      `That is ${c.value(c.out("aelOverMpe"), "times")} the exposure limit. A narrow beam at the Class 1 limit would use up the daily exposure after ${c.value(t / 3600, "hours", 2)}.`,
      "A class rates the product, not a working day beside it. For long work near one, compare the exposure itself with the limit, and count all sources of the day.",
    ];
  },
  check(c) {
    const P = 10 * (Math.PI / 4) * 1e-3 ** 2;
    const H = (P * 30000) / ((Math.PI / 4) * 3.5e-3 ** 2);
    return {
      text:
        `10 W/m² over a 1 mm opening is ${c.value(P * 1e6, "µW")}. Spread over 3.5 mm for 30 000 s, that power gives ${c.value(H / 1e3, "kJ/m²")}, ${c.value(H / 1e4, "times")} the limit of 10 kJ/m².`,
      pass: Math.abs((P * 1e3) / c.out("cwPower") - 1) < 1e-6 && Math.abs(H / 1e4 / c.out("aelOverMpe") - 1) < 1e-6,
    };
  },
});
