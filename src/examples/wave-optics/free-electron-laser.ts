import { c as c0, eV, m_e } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/free-electron-laser",
  title: "How long must an X-ray undulator be?",
  scenario:
    "A free-electron laser is to deliver X-rays near 0.15 nm. The accelerator gives 13.6 GeV electrons with 3 kA peak current. " +
    "The undulators have a 30 mm period and K = 3.5. Are 100 m of them enough?",
  inputs: { electronEnergy: 13600, undulatorPeriod: 30, undulatorK: 3.5, undulatorLength: 100, beamCurrent: 3000, beamEmittance: 0.5, betaFunction: 25, energySpread: 0.0001 },
  results: ["wavelength", "rho", "gainLength", "saturationLength", "saturationPower"],
  steps(c) {
    return [
      `Electrons of this energy radiate at ${c.output("wavelength")} in the undulator.`,
      `The Pierce parameter ρ is ${c.output("rho")}. It sets both the growth of the light and the share of the beam power that ends up in it.`,
      `The power grows by a factor e every ${c.output("gainLength")}. Starting from noise it levels off after ${c.output("saturationLength")} at ${c.value(c.out("saturationPower") / 1e3, "GW")}.`,
      `The undulator of 100 m is long enough and leaves ${c.value(100 - c.out("saturationLength"), "m", 2)} in reserve. That is welcome, because the model assumes a perfectly straight beam and perfect undulators.`,
    ];
  },
  check(c) {
    const gamma = 1 + (13600e6 * eV) / (m_e * c0 ** 2);
    const lambda = (0.03 / (2 * gamma ** 2)) * (1 + 3.5 ** 2 / 2);
    const lengths = c.out("saturationLength") / c.out("gainLength");
    return {
      text:
        `The electrons have a Lorentz factor of ${c.value(gamma, "")}, and λ_u(1 + K²/2)/(2γ²) gives ${c.value(lambda * 1e9, "nm")}. ` +
        `Saturation comes after ${c.value(lengths, "gain lengths")}, close to the rule of thumb of 20.`,
      pass: Math.abs((lambda * 1e9) / c.out("wavelength") - 1) < 1e-6 && lengths > 15 && lengths < 25,
    };
  },
});
