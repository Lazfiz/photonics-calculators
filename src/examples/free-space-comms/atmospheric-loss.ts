import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/atmospheric-loss",
  title: "A 1.5 km rooftop link in haze",
  scenario:
    "Two rooftops 1.5 km apart are linked at 1550 nm. On hazy days the visibility drops to 2 km. How much of the link margin does " +
    "the haze use up?",
  inputs: { wavelength: 1550, visibility: 2, linkLength: 1.5 },
  results: ["attenuation", "pathLoss", "transmittance"],
  steps(c) {
    return [
      `At this visibility the droplets scatter as λ^(−q) with q = ${c.output("kimExponent")}, the exponent of Kim's law.`,
      `At 1550 nm the haze takes ${c.output("attenuation")}. Scattering by the air itself, ${c.output("rayleighAttenuation")}, can be ignored.`,
      `Over 1.5 km that is ${c.output("pathLoss")}; ${c.output("transmittance")} of the light arrives.`,
      "In dense fog, below 0.5 km of visibility, q falls to zero and the longer wavelength no longer helps. Beam spreading and " +
        "pointing come on top.",
    ];
  },
  check(c) {
    const green = (-10 * Math.log10(0.02)) / (c.inputs.visibility as number);
    const ratio = c.out("attenuation") / green;
    return {
      text:
        "Visibility is the distance over which 2 % of green light remains, 17 dB. Over 2 km " +
        `that is ${c.value(green, "dB/km")} at 550 nm. The infrared loss is ${c.value(ratio, "")} of it: less than green, as expected for haze.`,
      pass: ratio > 550 / 1550 && ratio < 1,
    };
  },
});
