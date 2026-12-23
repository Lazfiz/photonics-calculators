import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/time-resolved",
  title: "Laser repetition rate for a 4.1 ns lifetime",
  scenario:
    "A fluorescent dye with a lifetime of 4.1 ns is measured by photon counting. The pulsed diode laser at 485 nm gives 70 ps pulses and can run at 80 or 40 MHz. " +
    "The detector responds in 150 ps. Does 40 MHz leave enough time for the decay?",
  inputs: { laserRepRate: 40, pulseWidthFs: 70000, laserWavelength: 485, instrumentResponse: 150, lifetime: 4.1, timeRange: 25 },
  results: ["period", "lateFraction", "centroidShift"],
  steps(c) {
    return [
      `At 40 MHz the pulses are ${c.output("period")} apart, about six lifetimes.`,
      `Only ${c.output("lateFraction")} of the photons arrive after the next pulse, so each decay starts from an almost dark sample.`,
      `At 80 MHz it would be ${c.value(100 * Math.exp(-12.5 / 4.1), "%")}. The tail of one decay would then sit under the next, and a fit of two or more lifetimes would have to allow for it.`,
      `The mean arrival time comes ${c.output("centroidShift")} after the laser pulse, which gives the lifetime without a fit. Counting only up to the next pulse makes it ` +
        `${c.value((100 * 25 * Math.exp(-25 / 4.1)) / (1 - Math.exp(-25 / 4.1)) / 4.1, "%", 2)} too short.`,
    ];
  },
  check(c) {
    const late = 100 * Math.exp(-25 / 4.1);
    const needed = -Math.log(0.01) * 4.1;
    return {
      text:
        `e^(−25/4.1) is ${c.value(late, "%")}. Less than 1 % left takes ln 100 = ${c.value(Math.log(100), "")} lifetimes or ${c.value(needed, "ns")}, so any rate below ` +
        `${c.value(1000 / needed, "MHz")} would do.`,
      pass: Math.abs(late / c.out("lateFraction") - 1) < 1e-6 && needed < c.out("period") && needed > 12.5,
    };
  },
});
