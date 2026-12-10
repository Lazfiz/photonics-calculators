import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/geometric-loss",
  title: "Geometric loss of a 500 m rooftop link",
  scenario:
    "A 1550 nm free-space link joins two buildings 500 m apart. The transmitter has a 25 mm aperture and a deliberately " +
    "wide 2 mrad beam, so that building sway doesn't break the link; the receiver has a 5 cm lens.",
  inputs: { txBeamDivergence: 2, range: 0.5, txAperture: 25, rxAperture: 5, wavelength: 1550 },
  results: ["beamDiameter", "topHatLoss", "gaussianLoss", "difference"],
  steps(c) {
    return [
      `The beam leaves at 25 mm and spreads by θR: after 500 m it is d_t + θR = ${c.output("beamDiameter")} across.`,
      `If the power were spread evenly (top-hat), the 5 cm lens would catch the ratio of the areas, ` +
        `${c.output("topHatCaptured")}: a loss of ${c.output("topHatLoss")}.`,
      `A Gaussian beam is brighter on axis. With w(R) = ${c.output("gaussianRadius")} the lens catches ` +
        `${c.output("gaussianCaptured")}, a loss of ${c.output("gaussianLoss")}. The top-hat estimate is ${c.output("difference")} ` +
        "pessimistic for a centred receiver.",
    ];
  },
  check(c) {
    const ratio = (c.inputs.rxAperture as number) / 100 / c.out("beamDiameter");
    const loss = -20 * Math.log10(ratio);
    return {
      text:
        `The top-hat loss is the diameter ratio in decibels: 20 log₁₀(${c.output("beamDiameter")} / 0.05 m) = ${c.value(loss, "dB")}. ` +
        "The Gaussian receiver catches nearly twice as much, close to the 3 dB of a Gaussian's doubled peak irradiance.",
      pass: Math.abs(loss - c.out("topHatLoss")) < 1e-9 && c.out("difference") > 2.5 && c.out("difference") < 3.5,
    };
  },
});
