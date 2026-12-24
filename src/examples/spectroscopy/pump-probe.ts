import { N_A, c as lightSpeed, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/pump-probe",
  title: "How large will the pump-probe signal be?",
  scenario:
    "A dye solution is excited at 400 nm with 200 µJ/cm² and probed at its absorption band at 500 nm. Its excited state relaxes in 1 ps and returns to the ground state in 20 ps. " +
    "Is the signal large enough for a detector that resolves 0.1 mOD?",
  inputs: { fluence: 200, tau1: 1, tau2: 20, tMax: 60 },
  results: ["excitedFraction", "peakDeltaA", "deltaTOverT", "bPeakTime"],
  steps(c) {
    return [
      `Each pulse brings ${c.value(c.out("photonFluence"), "photons per cm²")} and excites ${c.output("excitedFraction")} of the molecules.`,
      `These molecules are missing from the ground state, so the sample gets clearer: ${c.output("peakDeltaA")} at most. That is ${c.value(Math.abs(c.out("peakDeltaA")) / 0.1, "times", 2)} what the detector resolves.`,
      `The transmission changes by ${c.output("deltaTOverT")}. The relaxed state is fullest after ${c.output("bPeakTime")}, and the scan of 60 ps covers three times the slow decay.`,
      "With about 1 % excited, the signal still follows the pulse energy. Much stronger pulses excite molecules twice, and the kinetics change.",
    ];
  },
  check(c) {
    const photons = 200e-6 / ((h * lightSpeed) / 400e-9), sigma = (Math.LN10 * 1e4 * 1000) / N_A;
    const front = photons * sigma, mean = (front * (1 - 10 ** -0.3)) / (0.3 * Math.LN10);
    const bleach = -0.5 * mean * 1000;
    return {
      text:
        `${c.value(photons, "photons per cm²")} times a cross-section of ${c.value(sigma, "cm²")} is ${c.value(100 * front, "%")} at the front face, or ${c.value(100 * mean, "%")} averaged over the depth. ` +
        `Taken from an absorbance of 0.5 that is ${c.value(bleach, "mOD")}. Emission and other bands change this only slightly.`,
      pass: Math.abs((100 * mean) / c.out("excitedFraction") - 1) < 1e-3 && Math.abs(bleach / c.out("peakDeltaA") - 1) < 0.03,
    };
  },
});
