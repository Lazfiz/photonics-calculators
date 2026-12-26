import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/eye-safety-fso",
  title: "A window in the path of an 850 nm link",
  scenario:
    "An 850 nm transmitter sends 20 mW from a 10 mm beam that spreads by 2 mrad. The beam passes a window 30 m away. " +
    "Someone could look straight into it from there with the naked eye. Is the exposure within the limit?",
  inputs: { wavelength: 850, txPower: 20, beamDia: 10, beamDivergence: 2, exposureTime: 10, distance: 30 },
  results: ["nohd", "beamDiameterAtDistance", "maxPowerAtDistance", "margin"],
  steps(c) {
    return [
      `The beam falls to the eye limit at ${c.output("nohd")}. Closer than that, a look into it exceeds the limit, and 850 nm is all but invisible, so nobody would blink.`,
      `At the window the beam is ${c.output("beamDiameterAtDistance")} wide. Up to ${c.output("maxPowerAtDistance")} would stay within the limit there, ${c.output("margin")} times the actual power.`,
      `That is a thin margin. The window lies only ${c.value(30 - c.out("nohd"), "m", 2)} beyond the hazard distance, and a beam with less spread would reach it.`,
      "Binoculars collect far more light and are not covered. Neither is anyone nearer to the transmitter, so its surroundings have to stay closed off.",
    ];
  },
  check(c) {
    const CA = 10 ** (0.002 * 150);
    const limit = 10 * CA * (Math.PI / 4) * 7e-3 ** 2;
    const share = 1 - Math.exp(-2 * (7 / c.out("beamDiameterAtDistance")) ** 2);
    return {
      text:
        `For looks of 10 s and more the limit is 10 C_A W/m², here ${c.value(10 * CA, "W/m²")}. Through a 7 mm pupil that is ${c.value(limit * 1e3, "mW")}. ` +
        `The pupil takes in ${c.value(100 * share, "%")} of the beam, so the beam may carry ${c.value((limit / share) * 1e3, "mW")}.`,
      pass: Math.abs(((limit / share) * 1e3) / c.out("maxPowerAtDistance") - 1) < 1e-3,
    };
  },
});
