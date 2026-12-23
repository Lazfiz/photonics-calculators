import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/rain-attenuation",
  title: "Heavy rain on a 1.5 km optical link",
  scenario:
    "A 1550 nm link over 1.5 km has 20 dB of margin in clear air. Does it survive a downpour of 25 mm/h, and " +
    "what about 50 mm/h?",
  inputs: { rainRate: 25, range: 1.5, mu: 0 },
  results: ["specificAttenuation", "pathAttenuation", "transmittance"],
  steps(c) {
    const heavier = 2 ** c.out("alpha");
    return [
      `The ITU-R law γ = kR^α gives ${c.output("specificAttenuation")} at 25 mm/h.`,
      `Over 1.5 km, with the corrections for path length and forward scattering, the rain takes ${c.output("pathAttenuation")}. The link holds.`,
      `Twice the rain costs 2^α = ${c.value(heavier, "")} times as much, about ${c.value(c.out("pathAttenuation") * heavier, "dB")}. That is over the margin.`,
      "Raindrops are far larger than the wavelength, so a change from 850 to 1550 nm gains nothing here.",
    ];
  },
  check(c) {
    const older = 1.076 * (c.inputs.rainRate as number) ** 0.67;
    return {
      text:
        `The older law of Carbonneau, 1.076 R^0.67 (tabulated in arXiv:1506.04836), gives ${c.value(older, "dB/km")}. The ITU-R value is ` +
        `${c.value(100 * (c.out("specificAttenuation") / older - 1), "%", 2)} higher.`,
      pass: Math.abs(c.out("specificAttenuation") / older - 1) < 0.15 && c.out("pathAttenuation") < 20,
    };
  },
});
