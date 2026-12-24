import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/polarization-scrambling",
  title: "Scrambler driven 4 % too weakly",
  scenario:
    "A two-stage electro-optic scrambler makes laser light look unpolarized to a slow detector. Each stage should swing by 2.405 rad, but the driver only reaches 2.3 rad. " +
    "How much polarization is left?",
  inputs: { amplitude1: 2.3, amplitude2: 2.3 },
  results: ["residualDop", "worstResidualDop"],
  steps(c) {
    return [
      "Each stage swings the polarization to and fro. At 2.405 rad the average over one swing is exactly zero.",
      `At 2.3 rad a little is left: a degree of polarization of ${c.output("residualDop")}.`,
      `No input polarization does worse than ${c.output("worstResidualDop")}, because the axes of the two stages stand at 45° to each other. A single stage would leave light along its own axis untouched.`,
      "The detector must average over many periods of the 1 kHz drive. A fast one still sees the polarization move.",
    ];
  },
  check(c) {
    const steps = 720;
    let sum = 0;
    for (let i = 0; i < steps; i++) sum += Math.cos(2.3 * Math.cos((2 * Math.PI * i) / steps));
    const average = sum / steps;
    const slope = 0.5191 * (2.4048 - 2.3);
    return {
      text:
        `Averaging cos(2.3 cos t) over one period by summation gives ${c.value(average, "")}. Near 2.405 the average changes by 0.519 per rad, so 0.105 rad too little makes about ${c.value(slope, "", 2)}.`,
      pass: Math.abs(average / c.out("residualDop") - 1) < 1e-4 && Math.abs(slope / average - 1) < 0.05,
    };
  },
});
