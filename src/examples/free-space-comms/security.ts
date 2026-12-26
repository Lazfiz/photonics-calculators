import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/security",
  title: "A listener beside the receiving telescope",
  scenario:
    "A 1550 nm link sends 3 dBm over 2 km through a 20 mm beam to a 10 cm telescope. Someone sets up an identical telescope 20 cm beside it. " +
    "How much of the signal do they get?",
  inputs: { txPower: 3, wavelength: 1550, txBeam: 20, linkRange: 2, rxAperture: 10, eveDistance: 2000, eveOffset: 0.2, eveAperture: 10 },
  results: ["bobPower", "evePower", "powerRatioDb", "snrEveDb", "secrecy"],
  steps(c) {
    return [
      `Diffraction widens the beam to a radius of ${c.value(c.out("bobBeamRadius") * 100, "cm")} at 2 km. The receiver collects ${c.output("bobPower")}.`,
      `The listener stands two beam radii off the axis and still gets ${c.value(c.out("evePower") * 1e3, "µW")}, which is ${c.output("powerRatioDb")} less.`,
      `With the same receiver that leaves a signal-to-noise ratio of ${c.output("snrEveDb")}: poor, but above the noise. In theory ${c.output("secrecy")} could still be sent without the listener learning anything.`,
      "This compares powers only. A listener closer to the axis, with a larger telescope or in scattered light, gets more. Encryption is still needed.",
    ];
  },
  check(c) {
    // The listener's share by adding up the Gaussian profile over the telescope's disc.
    const P = 10 ** 0.3, w = c.out("eveBeamRadius"), a = 0.05, d = 0.2, n = 400;
    const share = (offset: number) => {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const x = (2 * (i + 0.5) / n - 1) * a, y = (2 * (j + 0.5) / n - 1) * a;
          if (x * x + y * y < a * a) sum += Math.exp((-2 * ((x + offset) ** 2 + y * y)) / w ** 2);
        }
      }
      return (P * 2 * sum * (2 * a / n) ** 2) / (Math.PI * w ** 2);
    };
    return {
      text:
        `Adding up the Gaussian profile point by point over the two telescopes gives ${c.value(share(0), "mW")} on the axis and ${c.value(share(d) * 1e3, "µW")} at 20 cm.`,
      pass: Math.abs(share(0) / c.out("bobPower") - 1) < 0.005 && Math.abs(share(d) / c.out("evePower") - 1) < 0.005,
    };
  },
});
