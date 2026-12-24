import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/acquisition-tracking",
  title: "Finding a terminal with a narrow receiver",
  scenario:
    "Two terminals search for each other. The pointing is known to 3 mrad (3σ), but the receiver sees a field of only 2 mrad. " +
    "Is it enough to stare, or must it scan? The scan runs at 5 °/s and the beacon arrives with 1 µW.",
  inputs: { fov: 2, uncertainty: 3, scanRate: 5 },
  results: ["stareProbability", "scanTime", "squareCoverage", "nea"],
  steps(c) {
    return [
      `Staring finds the other terminal in only ${c.output("stareProbability")} of the attempts.`,
      `A raster over the whole uncertainty takes ${c.value(c.out("scanLines"), "lines", 1)} and ${c.output("scanTime")}, and it covers ${c.output("squareCoverage")} of the cases. The time to turn at the end of a line comes on top.`,
      `The beacon is ${c.output("beaconMargin")} above the sensitivity. Haze or a dirty window may cost no more than that, or the scan passes the terminal without seeing it.`,
      `Once locked, the noise of the quadrant detector is ${c.output("nea")} per axis, far below the ${c.output("diffractionAngle")} of the diffraction angle. Vibration then sets the limit, not the detector.`,
    ];
  },
  check(c) {
    const lines = 6 / 2;
    const time = (lines * 6e-3) / ((5 * Math.PI) / 180);
    const square = 100 * 0.9973 ** 2;
    return {
      text:
        `The square is 6 mrad wide, so it takes 3 lines of 6 mrad: 18 mrad at 87.3 mrad/s last ${c.value(time, "s")}. ` +
        `Each axis stays within 3σ in 99.73 % of the cases, and both do in ${c.value(square, "%", 4)}.`,
      pass: Math.abs(time / c.out("scanTime") - 1) < 1e-6 && Math.abs(square - c.out("squareCoverage")) < 0.01,
    };
  },
});
