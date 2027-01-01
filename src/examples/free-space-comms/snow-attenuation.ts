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
      `Over 500 m that is ${c.output("pathAttenuation")}, and ${c.output("transmittance")} of the light arrives. The link drops out: the reserve is ${c.value(c.out("pathAttenuation") - 10, "dB")} too small.`,
      `A person sees about ${c.output("visibility")} far in such snow. The visibility from a weather station is therefore a usable warning sign.`,
      "The formula is a fit to measurements, and snowfall differs a lot from one storm to the next: the real loss can be two to three times higher or lower. Wet snow at the same rate weakens the beam less, but it sticks to the window.",
    ];
  },
  check(c) {
    const loss = 4.342945 * (3.912023 / (1.2 * 2 ** -0.915)) * 0.5;
    const viaVisibility = 100 * Math.exp((-3.912 * 0.5) / c.out("visibility"));
    return {
      text:
        `By hand, the measured visibility law gives 1.2 × 2^−0.915 = ${c.value(1.2 * 2 ** -0.915, "km")}, and 4.343 × 3.912 divided by that is ${c.value(2 * loss, "dB/km")}, half of it over 500 m. ` +
        `The definition of visibility, e^(−3.912 L/V), leads to a transmission of ${c.value(viaVisibility, "%")}.`,
      pass: Math.abs(loss / c.out("pathAttenuation") - 1) < 1e-6 && Math.abs(viaVisibility / c.out("transmittance") - 1) < 1e-3,
    };
  },
});
