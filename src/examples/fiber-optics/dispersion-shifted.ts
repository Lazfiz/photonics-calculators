import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/dispersion-shifted",
  title: "Low-dispersion fibre for a 60 km span",
  scenario:
    "A 10 Gb/s link at 1550 nm has to cross 60 km without dispersion compensation. The laser has a spectral width of 0.05 nm. " +
    "Is a fibre with low but non-zero dispersion (NZ-DSF) good enough?",
  inputs: { fiberType: "NZDSF_PLUS", wavelength: 1550, fiberLength: 60, bitRate: 10, spectralWidth: 0.05 },
  results: ["dispersion", "accumulated", "limitedLength", "loss"],
  steps(c) {
    return [
      `At 1550 nm this fibre has a dispersion of ${c.output("dispersion")}, about a quarter of the value of standard fibre.`,
      `Over 60 km that adds up to ${c.output("accumulated")}. The pulses stay separate up to ${c.output("limitedLength")}, so 60 km work, with a reserve of ${c.value(c.out("limitedLength") - 60, "km", 1)}.`,
      `The fibre also loses ${c.output("loss")}. The receiver has to cope with that independently of the dispersion.`,
      "The dispersion is kept above zero on purpose. At zero, neighbouring wavelength channels would stay in step and mix. The values are typical ones, and the data sheet of the actual cable decides.",
    ];
  },
  check(c) {
    const beta2 = (4.5e-6 * 1550e-9 ** 2) / (2 * Math.PI * c0);
    const a = (4.5e-6 * 0.05e-9) ** 2, target = 25e-12 ** 2;
    const L = (-beta2 + Math.sqrt(beta2 ** 2 + 4 * a * target)) / (2 * a);
    return {
      text:
        `At 10 Gb/s the pulses may reach an rms width of a quarter bit, 25 ps. The best pulse grows to √(|β₂|L + (DLσ_λ)²) with |β₂| = ${c.value(beta2 * 1e27, "ps²/km")}. ` +
        `That reaches 25 ps after ${c.value(L / 1e3, "km")}.`,
      pass: Math.abs(L / 1e3 / c.out("limitedLength") - 1) < 0.002,
    };
  },
});
