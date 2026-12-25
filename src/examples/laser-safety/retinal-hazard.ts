import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/retinal-hazard",
  title: "A 5 mW alignment laser and the blink reflex",
  scenario:
    "A red 633 nm alignment laser of 5 mW has a beam of 0.8 mm. Someone looks into it by accident, and the blink reflex ends the exposure after 0.25 s. " +
    "How does that compare with the exposure limit?",
  inputs: { wavelength: 633, power: 5, beamDiam: 0.8, exposureTime: 0.25 },
  results: ["imageDiameter", "retinalIrradiance", "maxPower", "powerOverMax"],
  steps(c) {
    return [
      `The whole beam fits through the pupil. The eye focuses it to a spot of about ${c.output("imageDiameter")} on the retina.`,
      `There the irradiance reaches ${c.value(c.out("retinalIrradiance") / 1e6, "MW/m²")}. For the same power spread over a 7 mm pupil, the eye raises the irradiance ${c.value(c.out("gainSevenMm"), "times")}.`,
      `The limit for 0.25 s is reached at ${c.output("maxPower")}. The laser is ${c.value(c.out("powerOverMax"), "times", 2)} above it, so the blink reflex alone is not enough protection.`,
      `Eyewear for alignment would need an optical density of at least ${c.value(Math.log10(c.out("powerOverMax")), "", 2)} for this one case. Looking on purpose, or through optics, is not covered.`,
    ];
  },
  check(c) {
    const H = 18 * 0.25 ** 0.75;
    const P = (H / 0.25) * (Math.PI / 4) * 7e-3 ** 2;
    return {
      text:
        `The limit for visible light is 18 t^0.75 J/m², ${c.value(H / 0.25, "W/m²")} over 0.25 s. Through a 7 mm pupil that is ${c.value(P * 1e3, "mW")}, ` +
        "the origin of the 1 mW limit of Class 2.",
      pass: Math.abs((P * 1e3) / c.out("maxPower") - 1) < 1e-3,
    };
  },
});
