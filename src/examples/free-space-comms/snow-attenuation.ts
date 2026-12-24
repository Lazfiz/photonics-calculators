import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/snow-attenuation",
  title: "Building-to-building link in snowfall",
  scenario:
    "A 1550 nm link spans 500 m between two buildings and has 10 dB in reserve for weather. " +
    "Dry snow falls at 2 mm/h, counted as melted water. Does the link stay up?",
  inputs: { type: "dry", snowRate: 2, range: 0.5 },
  results: ["pathAttenuation", "specificAttenuation", "transmittance", "visibility"],
  steps(c) {
    return [
      `Dry snow at this rate costs ${c.output("specificAttenuation")}.`,
      `Over 500 m that is ${c.output("pathAttenuation")}, and ${c.output("transmittance")} of the light arrives. The link holds, with ${c.value(10 - c.out("pathAttenuation"), "dB")} left.`,
      `A person sees about ${c.output("visibility")} far in such snow. The visibility from a weather station is therefore a usable warning sign.`,
      "The formula is a fit to measurements, and snowfall differs a lot from one storm to the next. Wet snow at the same rate weakens the beam less, but it sticks to the window.",
    ];
  },
  check(c) {
    const loss = (5.42e-5 * 1550 + 5.4958776) * 2 ** 1.38 * 0.5;
    const viaVisibility = 100 * Math.exp((-3.912 * 0.5) / c.out("visibility"));
    return {
      text:
        `By hand, the dry-snow fit is (5.42 × 10⁻⁵ × 1550 + 5.496) × 2^1.38 = ${c.value(2 * loss, "dB/km")}, half of it over 500 m. ` +
        `The definition of visibility, e^(−3.912 L/V), leads to a transmission of ${c.value(viaVisibility, "%")}.`,
      pass: Math.abs(loss / c.out("pathAttenuation") - 1) < 1e-6 && Math.abs(viaVisibility / c.out("transmittance") - 1) < 1e-3,
    };
  },
});
