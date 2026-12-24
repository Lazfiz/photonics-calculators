import { defineExample } from "../types";

export default defineExample({
  href: "/materials/raman-scattering",
  title: "Diamond Raman shifter for 1064 nm pulses",
  scenario:
    "A diamond 8 mm long shifts laser pulses from 1064 nm to a longer wavelength. The pulses reach 0.2 GW/cm² in the crystal. " +
    "Which wavelength results, and does one pass suffice?",
  inputs: { material: "diamond", pumpWl: 1064, intensity: 0.2, length: 8 },
  results: [["stokes", 4], "gain", "gainExponent", "gainDb"],
  steps(c) {
    return [
      `Each photon leaves part of its energy as a vibration of the diamond, 1332 cm⁻¹. The rest comes out at ${c.output("stokes", 4)}.`,
      `Diamond has a Raman gain of ${c.output("gain")} at this wavelength, one of the highest of all crystals.`,
      `Over 8 mm the exponent is ${c.output("gain")} × 0.2 GW/cm² × 0.8 cm = ${c.output("gainExponent")}. Light at the new wavelength grows by ${c.output("gainDb")} in one pass.`,
      "To start from nothing but noise, the exponent has to be about 25. The crystal is therefore placed between two mirrors for the new wavelength, or a weak beam at that wavelength is sent in as well.",
    ];
  },
  check(c) {
    const stokes = 1e7 / (1e7 / 1064 - 1332);
    return {
      text:
        `1064 nm is ${c.value(1e7 / 1064, "cm⁻¹", 4)}; less 1332 cm⁻¹ this leaves ${c.value(stokes, "nm", 4)}. e to the power ${c.output("gainExponent")} is a gain of ${c.value(Math.exp(2.72), "")}. ` +
        `At most ${c.value((100 * 1064) / stokes, "%")} of the energy can go into the new wavelength, one photon for one.`,
      pass: Math.abs(stokes / c.out("stokes") - 1) < 1e-3 && Math.abs(17 * 0.2 * 0.8 - c.out("gainExponent")) < 1e-6,
    };
  },
});
