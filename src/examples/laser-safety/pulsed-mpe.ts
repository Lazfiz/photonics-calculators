import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/pulsed-mpe",
  title: "A 10 µJ green pulse and the eye limit",
  scenario:
    "A frequency-doubled Q-switched laser gives 10 µJ pulses of 5 ns at 532 nm, ten per second, in a 3 mm beam. The exposure is " +
    "taken as 0.25 s, the time of the blink reflex.",
  inputs: { wavelength: 532, pulseEnergy: 10, pulseDuration: 5, prf: 10, exposureTime: 0.25, beamDiam: 3, alpha: 0 },
  results: ["maxPulseEnergy", "pulseOverMax", ["pulses", 1]],
  steps(c) {
    return [
      `Up to ${c.output("pulses", 1)} pulses arrive in 0.25 s. The first one is over long before the eye can close.`,
      `The limit for a single pulse is the strictest rule here: ${c.output("maxPulseEnergy")} through the 7 mm pupil.`,
      `One pulse carries ${c.output("pulseOverMax")} times that. The average power, ` +
        `${c.value((c.inputs.pulseEnergy as number) * (c.inputs.prf as number) / 1000, "mW")}, hides it completely.`,
      `Eyewear would need an optical density above log₁₀ ${c.output("pulseOverMax")} = ${c.value(Math.log10(c.out("pulseOverMax")), "")}, ` +
        "before any safety factor.",
      "This is the eye limit for looking into the direct beam. It does not cover viewing through a telescope or loupe, the skin, " +
        "or light left over at 1064 nm.",
    ];
  },
  check(c) {
    const area = Math.PI * 3.5e-3 ** 2;
    const limit = 2e-3 * area * 1e6;
    return {
      text:
        `ICNIRP 2013 allows 2 mJ/m² for one pulse of this length at 532 nm. Over a 7 mm pupil, ${c.value(area * 1e6, "mm²")}, that is ` +
        `${c.value(limit, "µJ")}.`,
      pass: Math.abs(limit / c.out("maxPulseEnergy") - 1) < 1e-3 && c.out("bindingRule") === 1,
    };
  },
});
