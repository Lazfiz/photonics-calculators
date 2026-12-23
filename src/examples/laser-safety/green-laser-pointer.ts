import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/green-laser-pointer",
  title: "A 50 mW green pointer seen from 1 km",
  scenario:
    "A pointer sold as 5 mW turns out to emit 50 mW at 532 nm. The beam starts 1.5 mm wide and spreads by 1.2 mrad. How far does the eye hazard " +
    "reach, and what does a pilot 1 km away see?",
  inputs: { power: 50, wavelength: 532, beamDia: 1.5, divergence: 1.2, distance: 1000 },
  results: ["nohd", "flashBlindRange", "glareRange", "distractionRange"],
  steps(c) {
    return [
      `Closer than ${c.output("nohd")} the beam exceeds the eye limit within the 0.25 s that a blink takes. The pointer is Class 3B, not 3R as sold.`,
      `At 1 km the beam is ${c.value(c.out("beamAtDistance") / 1e3, "m", 2)} wide and peaks at ${c.output("peakIrradiance")}. That is above the 5 µW/cm² at which glare begins.`,
      `Glare is possible out to ${c.value(c.out("glareRange") / 1e3, "km")} and distraction out to ${c.value(c.out("distractionRange") / 1e3, "km")}: the danger to an aircraft ` +
        "reaches much farther than the danger to the eye.",
      `The hazard distance of ${c.output("nohd", 2)} holds for the direct beam and the naked eye. Binoculars collect more light and extend the hazard distance, mirrors send the beam elsewhere, and green pointers ` +
        "can also leak invisible infrared. None of this is in the result.",
    ];
  },
  check(c) {
    const r = c.out("nohd");
    const d = Math.hypot(1.5, r * 1.2);
    const inPupil = 50 * (1 - Math.exp((-2 * 7 ** 2) / d ** 2));
    const glare = Math.sqrt((8 * 0.05) / (Math.PI * 0.05)) / 1.2e-3;
    return {
      text:
        `At the hazard distance the beam is ${c.value(d, "mm")} wide and sends ${c.value(inPupil, "mW")} through a 7 mm pupil, close to the familiar 1 mW of a Class 2 beam. ` +
        `A 50 mW beam peaks at 5 µW/cm² where it is ${c.value(glare * 1.2e-3, "m")} wide, after ${c.value(glare / 1e3, "km")}.`,
      pass: Math.abs(inPupil - 0.98) < 0.01 && Math.abs(glare / c.out("glareRange") - 1) < 1e-4 && c.out("classRank") === 6 && c.out("peakIrradiance") > 5,
    };
  },
});
