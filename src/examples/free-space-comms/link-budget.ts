import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/link-budget",
  title: "Link budget of a 2 km building-to-building optical link",
  scenario:
    "A 1550 nm free-space link joins two buildings 2 km apart. The transmitter sends 10 dBm in a 1 mrad beam, the " +
    "receiver has an 8 cm aperture and −35 dBm sensitivity. Clear air costs 0.5 dB/km, and optics and pointing take 3 dB.",
  inputs: {
    txPower: 10, divergence: 1, rxAperture: 8, range: 2, wavelength: 1550, atmosphere: 0.5, misc: 3, sensitivity: -35,
  },
  results: ["fspl", "receivedPower", "margin"],
  steps(c) {
    return [
      `The transmitter's gain is 8/θ² = ${c.output("txGain")}, with θ the half-angle of ${(c.inputs.divergence as number) / 2} mrad, ` +
        `and the receiver's is (πD/λ)² = ${c.output("rxGain")}.`,
      `Free-space path loss over 2 km is ${c.output("fspl")}, and the air takes ${c.output("atmosphericLoss")}.`,
      `The receiver gets ${c.output("receivedPower")}, leaving ${c.output("margin")} over its sensitivity for haze, ` +
        "scintillation and ageing.",
    ];
  },
  check(c) {
    const friis = (c.inputs.txPower as number) + c.out("txGain") + c.out("rxGain") - c.out("fspl") - c.out("atmosphericLoss") -
      (c.inputs.misc as number);
    return {
      text:
        `Adding up in dB: 10 + ${c.output("txGain", 4)} + ${c.output("rxGain", 4)} − ${c.output("fspl", 4)} − ` +
        `${c.output("atmosphericLoss")} − 3 dB = ${c.value(friis, "dBm", 4)}, within 0.01 dB of the exact Gaussian capture, ` +
        `${c.output("receivedPower", 4)}. The margin is ${c.output("receivedPower", 4)} − (−35 dBm) = ${c.output("margin", 4)}.`,
      pass: Math.abs(friis - c.out("receivedPower")) < 0.02 &&
        Math.abs(c.out("receivedPower") - (c.inputs.sensitivity as number) - c.out("margin")) < 1e-9,
    };
  },
});
