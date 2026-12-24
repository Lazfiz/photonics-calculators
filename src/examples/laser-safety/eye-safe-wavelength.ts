import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/eye-safe-wavelength",
  title: "Rangefinder at 1064 or 1550 nm",
  scenario:
    "A pulsed rangefinder sends 1 mJ in 5 ns, 20 times per second, in a 10 mm beam. The team can choose between 1064 and 1550 nm. " +
    "How do both compare with the exposure limits of the eye for 10 s?",
  inputs: { pulseEnergy: 1, pulseWidth: 5, beamDiam: 10, prf: 20, exposureTime: 10 },
  results: ["maxEnergy1064", "maxEnergy1550", "pulseOverMax1064", "pulseOverMax1550"],
  steps(c) {
    return [
      `At 1064 nm the eye focuses the beam on the retina. The limit is ${c.value(1000 * c.out("maxEnergy1064"), "µJ")} per pulse, and the beam is ${c.output("pulseOverMax1064")} times over it.`,
      `At 1550 nm the front of the eye absorbs the light. The limit rises to ${c.output("maxEnergy1550")} per pulse, and 1 mJ is ${c.output("pulseOverMax1550", 2)} of it.`,
      `The change of wavelength gains a factor of ${c.value(c.out("maxEnergy1550") / c.out("maxEnergy1064"), "", 2)}. That is why many rangefinders use 1550 nm.`,
      "The ratio at 1550 nm holds only for this beam width, pulse rate and time. A narrower or focused beam, a telescope in the beam, the skin and a fault in the laser are not covered. The class of the product follows from measurements according to the standard.",
    ];
  },
  check(c) {
    const area = Math.PI * 1.75e-3 ** 2;
    const share = 1 - Math.exp(-2 * (1.75 / 5) ** 2);
    const perPulse = ((1000 / 20) * area * 1e3) / share;
    return {
      text:
        `At 1550 nm the mean irradiance over 10 s may be 0.1 W/cm². At 20 pulses per second that is 5 mJ/cm² per pulse, or ${c.value(50 * area * 1e3, "mJ")} over a circle of 3.5 mm. ` +
        `The circle holds ${c.value(100 * share, "%")} of the 10 mm beam, which allows ${c.value(perPulse, "mJ")} in the whole beam.`,
      pass: Math.abs(perPulse / c.out("maxEnergy1550") - 1) < 1e-3,
    };
  },
});
