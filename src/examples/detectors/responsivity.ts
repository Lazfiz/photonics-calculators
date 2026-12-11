import { c as C, h, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/responsivity",
  title: "Responsivity of a silicon photodiode at 850 nm",
  scenario:
    "A silicon photodiode receives 850 nm light from a VCSEL. Its quantum efficiency at that wavelength is 0.85. What " +
    "photocurrent does 1 mW give, and how close is the diode to the physical limit?",
  inputs: { quantumEfficiency: 0.85, wavelength: 850 },
  results: ["responsivity", "idealResponsivity", "photocurrent"],
  steps(c) {
    return [
      `Each joule of 850 nm light is ${c.value(c.out("photonsPerWatt"), "photons")}.`,
      `If every photon gave one electron, the responsivity would be qλ/(hc) = ${c.output("idealResponsivity")}.`,
      `With η = ${c.input("quantumEfficiency")} the diode gives ${c.output("responsivity")}, so 1 mW makes ` +
        `${c.output("photocurrent")} of photocurrent.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const R = ((c.inputs.quantumEfficiency as number) * q * lambda) / (h * C);
    return {
      text: `0.85 × q × 850 nm/(hc) = ${c.value(R, "A/W", 4)}, or η × λ[nm]/1239.84 in the usual shorthand.`,
      pass: Math.abs(R / c.out("responsivity") - 1) < 1e-9 && Math.abs(R * 1000 / c.out("photocurrent") - 1) < 1e-9,
    };
  },
});
