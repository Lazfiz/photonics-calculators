import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/ftir-resolution",
  title: "Scan settings for a 0.5 cm⁻¹ FTIR spectrum of a gas cell",
  scenario:
    "A gas-phase infrared spectrum needs 0.5 cm⁻¹ resolution. The FTIR takes one sample per fringe of its 633 nm " +
    "HeNe reference, so the highest wavenumber it records is 7899 cm⁻¹. The mirror moves at 0.6329 cm/s, and the " +
    "interferogram gets Happ–Genzel apodization.",
  inputs: { maxOPD: 2, spectralRange: 7899, mirrorVelocity: 0.6329, apodization: "happ-genzel" },
  results: ["nominalResolution", "ilsFwhm", "points", "scanTime"],
  steps(c) {
    return [
      `The nominal resolution is 1/L, so a ${c.input("maxOPD")} maximum path difference gives ` +
        `${c.output("nominalResolution")}.`,
      `Happ–Genzel apodization suppresses the sidelobes of the line shape to ${c.output("sidelobe")} but widens it ` +
        `${c.output("fwhmRatio")} times: each line is ${c.output("ilsFwhm")} wide at half height.`,
      `Sampling every ${c.output("sampleStep")} out to ${c.input("maxOPD")} takes ${c.output("points")} points.`,
      `The path difference is twice the mirror travel, so one scan takes L/(2v) = ${c.output("scanTime")}, and the ` +
        `detector sees the highest wavenumber at ${c.output("modulationFrequency")}.`,
    ];
  },
  check(c) {
    const L = c.inputs.maxOPD as number;
    const sigma = c.inputs.spectralRange as number;
    const v = c.inputs.mirrorVelocity as number;
    const points = 2 * L * sigma;
    const time = L / (2 * v);
    const fmod = (2 * v * sigma) / 1000;
    const fringes = (2 * v) / 633e-7 / 1000; // kHz: the HeNe reference passes one fringe per 633 nm of path difference
    return {
      text:
        `2Lσ_max = 2 × 2 cm × 7899 cm⁻¹ = ${c.value(points, "", 5)} points, L/(2v) = ${c.value(time, "s")} and ` +
        `2vσ_max = ${c.value(fmod, "kHz")}: half the ${c.value(fringes, "kHz")} sample rate, one sample per HeNe fringe.`,
      pass: Math.abs(points / c.out("points") - 1) < 1e-9 && Math.abs(time / c.out("scanTime") - 1) < 1e-9 &&
        Math.abs(fmod / c.out("modulationFrequency") - 1) < 1e-9 && Math.abs(fringes / (2 * fmod) - 1) < 1e-3 && c.out("ilsFwhm") < c.out("nominalResolution"),
    };
  },
});
