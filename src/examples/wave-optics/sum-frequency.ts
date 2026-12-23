import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/sum-frequency",
  title: "Green light at 528 nm from 792 nm and 1584 nm",
  scenario:
    "Pu et al. (Appl. Phys. Lett. 91, 131120, 2007) mix light at 792 nm with light at twice that wavelength, 1584 nm. Here 1 W and 0.5 W " +
    "cross 10 mm of periodically poled lithium niobate in beams of 50 µm radius. What comes out, and which poling does it need?",
  inputs: { lambda1: 792, lambda2: 1584, power1: 1000, power2: 500, n1: 2.1764, n2: 2.1366, n3: 2.2353 },
  results: ["sfgWavelength", "sfgPower", "qpmPeriod"],
  steps(c) {
    return [
      `The frequencies add: 1/λ₃ = 1/λ₁ + 1/λ₂ gives ${c.output("sfgWavelength")}.`,
      `The crystal carries the green light more slowly, so the waves slip out of step. Flipping the crystal axis every half of ${c.output("qpmPeriod")} puts them back.`,
      `The crystal then makes ${c.value(c.out("sfgPower") / 1e3, "mW")} of green, ${c.output("normalizedEfficiency")} of the product of the two powers.`,
      `Only ${c.output("photonConversion", 2)} of the photons in the weaker beam are used, so the inputs stay as they were. Tighter beams give more, until the focus ` +
        "becomes shorter than the crystal.",
    ];
  },
  check(c) {
    const photons = (mW: number, nm: number) => (mW * 1e-3 * nm * 1e-9) / (h * c0);
    const green = photons(c.out("sfgPower") / 1e3, c.out("sfgWavelength"));
    const rates = [photons(1000, 792), photons(500, 1584)];
    return {
      text:
        `The paper prints 528 nm. Each green photon takes one from each beam: ${c.value(green, "")} per second out of ${c.value(Math.min(...rates), "")} is ` +
        `${c.value((100 * green) / Math.min(...rates), "%", 2)}.`,
      pass: Math.abs(c.out("sfgWavelength") - 528) < 0.5 && Math.abs((100 * green) / Math.min(...rates) / c.out("photonConversion") - 1) < 1e-6,
    };
  },
});
