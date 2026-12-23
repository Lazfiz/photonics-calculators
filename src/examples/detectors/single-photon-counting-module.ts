import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/single-photon-counting-module",
  title: "Reading a photon counter at half a million counts per second",
  scenario:
    "A silicon counting module receives 0.2 pW at 780 nm. It detects 65 % of the photons, is blind for 45 ns after each count and has 250 dark counts per " +
    "second. How far off is the displayed rate?",
  inputs: { incidentPower: 2e-13, wavelength: 780, quantumEff: 0.65, deadTime: 45, darkCountRate: 250, afterpulseProb: 0.005, gateTime: 1 },
  results: ["recordedRate", "deadTimeLoss", "totalOutput", "snr"],
  steps(c) {
    return [
      `0.2 pW is ${c.value(c.out("incidentPhotons"), "")} photons per second. With dark counts, ${c.value(c.out("avalancheRate"), "")} avalanches per second would occur.`,
      `The dead time hides ${c.output("deadTimeLoss")} of them, so ${c.value(c.out("recordedRate"), "")} remain.`,
      `Afterpulses add back ${c.value(c.out("afterpulseRate"), "")} false counts per second. The display shows ${c.value(c.out("totalOutput"), "")}.`,
      `Counting for 1 s leaves an uncertainty of ${c.value(100 / c.out("snr"), "%", 2)}. The dead-time error is ${c.value(c.out("deadTimeLoss") / (100 / c.out("snr")), "", 2)} times larger, so the ` +
        `correction factor of ${c.output("correction", 4)} is worth applying.`,
    ];
  },
  check(c) {
    const photons = (2e-13 * 780e-9) / (h * c0);
    const blind = c.out("recordedRate") * 45e-9;
    const recovered = c.out("recordedRate") / (1 - blind);
    return {
      text:
        `Each recorded count blinds the module for 45 ns, ${c.value(100 * blind, "%")} of every second. Counting only the open time, the rate is ${c.value(recovered, "s⁻¹")}, ` +
        `which matches 0.65 × ${c.value(photons, "s⁻¹")} plus 250 dark counts.`,
      pass: Math.abs(recovered / (0.65 * photons + 250) - 1) < 1e-6 && Math.abs(100 * blind / c.out("deadTimeLoss") - 1) < 1e-6,
    };
  },
});
