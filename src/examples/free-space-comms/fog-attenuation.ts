import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/fog-attenuation",
  title: "Fog attenuation of an 850 nm link at 500 m visibility",
  scenario:
    "An 850 nm free-space link spans 1 km. A weather station reports 500 m visibility in fog. How much does the fog " +
    "take, and could a longer wavelength help?",
  inputs: { model: "kim", visibility: 0.5, wavelength: 850, range: 1 },
  results: ["extinction", "specificAttenuation", "transmittance"],
  steps(c) {
    return [
      "Visibility is where contrast falls to 2 %, so at 550 nm the extinction is −ln(0.02)/V = 3.912/V.",
      `In Kim's model, fog (V ≤ 0.5 km) has the exponent q = ${c.output("exponentQ", 1)}: the extinction no longer ` +
        `depends on wavelength, ${c.output("extinction")} at ${c.input("wavelength")}. A longer wavelength doesn't help.`,
      `That is ${c.output("specificAttenuation")}, so ${c.output("transmittance")} of the light survives 1 km. Few ` +
        "link budgets can spare that much; the link needs a radio backup or a shorter span.",
    ];
  },
  check(c) {
    const kosch = -Math.log(0.02) / (c.inputs.visibility as number);
    const dB = 10 * Math.log10(Math.E) * c.out("extinction");
    return {
      text:
        `3.912/0.5 km = ${c.value(kosch, "km⁻¹")}; the model's ${c.output("extinction")} differs only by Rayleigh scattering ` +
        `of air. 4.343 × ${c.output("extinction")} = ${c.value(dB, "dB/km")}.`,
      pass: Math.abs(c.out("extinction") - kosch) < 0.02 && Math.abs(dB / c.out("specificAttenuation") - 1) < 1e-9,
    };
  },
});
