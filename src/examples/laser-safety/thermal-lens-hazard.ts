import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/thermal-lens-hazard",
  title: "How long plastic eyewear withstands 0.5 W",
  scenario:
    "Polycarbonate laser eyewear, 3 mm thick, absorbs 95 % of a 0.5 W beam in a thin layer at the front. The beam is 4 mm wide. " +
    "The optical density is high enough on paper. How warm does the filter get in 0.25 s, and when does it soften?",
  inputs: { material: "polycarbonate", deposition: "surface", power: 500, beamDiameter: 4, exposureTime: 0.25, absorption: 0.95, thickness: 3 },
  results: ["temperatureRise", "timeToTg", "maxAbsorbedPower", "meanIrradiance"],
  steps(c) {
    return [
      `In 0.25 s the centre of the spot warms by ${c.output("temperatureRise")}.`,
      `It reaches the glass transition after ${c.output("timeToTg")}. From then on the plastic softens, and its optical density can no longer be relied on.`,
      "Plastic conducts heat badly, so the spot heats up long before the rest of the filter gets warm. A thicker filter doesn't help here.",
      "The result is an estimate for one material and one beam. It doesn't show that the eyewear is suitable: that takes the damage threshold that the maker states for this wavelength and exposure, and eyewear is never meant for looking into the beam.",
    ];
  },
  check(c) {
    const peak = (2 * 0.95 * 0.5) / (Math.PI * 2e-3 ** 2);
    const kappa = 0.2 / (1200 * 1200);
    const rise = ((2 * peak) / 0.2) * Math.sqrt((kappa * 0.25) / Math.PI);
    return {
      text:
        `In 0.25 s heat travels only √(4κt) = ${c.value(1e3 * Math.sqrt(4 * kappa * 0.25), "mm")} in polycarbonate, far less than the spot is wide. Without any sideways flow the surface warms by ` +
        `2q√(κt/π)/K = ${c.value(rise, "K")}. The true value must be slightly lower.`,
      pass: c.out("temperatureRise") < rise && c.out("temperatureRise") > 0.93 * rise,
    };
  },
});
