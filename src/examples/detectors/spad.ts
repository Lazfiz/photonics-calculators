import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/spad",
  title: "Count loss of a silicon SPAD at 1.6 million counts per second",
  scenario:
    "A silicon single-photon detector receives 1 pW at 650 nm. It detects half of the photons, needs 50 ns to recover after each count, and is cooled from 20 to 0 °C. " +
    "How many counts are missed, and do dark counts matter?",
  inputs: {
    pde: 0.5, dcr: 100, refTemperature: 20, temperature: 0, activationEnergy: 0.55, deadTime: 50, afterpulseProb: 0.01, opticalPower: -90, wavelength: 650, gateTime: 0.001,
  },
  results: ["photonRate", "recordedRate", "countLoss", "darkCountRate", "snr"],
  steps(c) {
    return [
      `One picowatt at 650 nm is ${c.value(c.out("photonRate") / 1e6, "million photons per second")}. Half of them would be counted by an ideal counter.`,
      `During the 50 ns after each count the detector is blind. It loses ${c.output("countLoss")} and records ${c.value(c.out("recordedRate") / 1e6, "million counts per second")}.`,
      `Cooling by 20 degrees cuts the dark counts from 100 to ${c.value(c.out("darkCountRate"), "per second", 2)}. At this light level they do not matter; for a faint signal they set the limit.`,
      `The loss is known and can be corrected. The noise cannot: in a gate of 1 ms the signal-to-noise ratio is ${c.output("snr")}.`,
    ];
  },
  check(c) {
    const photons = (1e-12 * 650e-9) / (h * c0);
    const dead = 0.5 * photons * 50e-9;
    const recorded = (0.5 * photons) / (1 + dead);
    return {
      text:
        `P λ/hc gives ${c.value(photons / 1e6, "million photons per second")}. At half of that rate, ${c.value(100 * dead, "%")} of a count falls into each dead time on average, so the share lost is ` +
        `${c.value(dead, "", 2)}/(1 + ${c.value(dead, "", 2)}) = ${c.value((100 * dead) / (1 + dead), "%")}.`,
      pass: Math.abs(recorded / c.out("recordedRate") - 1) < 1e-3 && Math.abs((100 * dead) / (1 + dead) / c.out("countLoss") - 1) < 1e-3,
    };
  },
});
