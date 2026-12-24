import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/sum-frequency-gen",
  title: "Where to look for the signal of a surface film",
  scenario:
    "A film of alkyl chains, one molecule thick, is probed by sum-frequency generation with an 800 nm beam and a tunable infrared beam from 2800 to 3050 cm⁻¹. " +
    "Which filter and detector does the signal need?",
  inputs: { visWavelength: 800, preset: "ch", irMinCm: 2800, irMaxCm: 3050 },
  results: ["sfgWavelengthMin", "sfgWavelengthMax", "strongestPeak", "strongestPeakWavelength"],
  steps(c) {
    return [
      `The two photons add their energies. While the infrared beam is tuned, the signal moves between ${c.output("sfgWavelengthMin")} and ${c.output("sfgWavelengthMax")}.`,
      `It is red light, which a silicon camera sees well. The 800 nm beam lies far enough away for a short-pass filter to block it.`,
      `The strongest line appears at ${c.output("strongestPeak", 4)}, the symmetric stretch of the CH₃ group at the end of the chain. Its signal is at ${c.output("strongestPeakWavelength", 4)}.`,
      "A strong CH₃ line and a weak CH₂ line mean well-ordered chains: in a straight chain the CH₂ contributions cancel. The line strengths used here are illustrative, not measured.",
    ];
  },
  check(c) {
    const sum = 1e7 / 800 + c.out("strongestPeak");
    return {
      text:
        `800 nm is ${c.value(1e7 / 800, "cm⁻¹", 5)}. Together with ${c.value(c.out("strongestPeak"), "cm⁻¹", 4)} that makes ${c.value(sum, "cm⁻¹", 5)}, and 10⁷ divided by it is ${c.value(1e7 / sum, "nm", 4)}.`,
      pass: Math.abs(1e7 / sum / c.out("strongestPeakWavelength") - 1) < 1e-6 && c.out("sfgWavelengthMax") < 800,
    };
  },
});
