import { c as C, h, eV } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/wavenumber-converter",
  title: "Choosing a laser and detector for the CO₂ band",
  scenario:
    "Carbon dioxide absorbs strongly at 2349 cm⁻¹, its asymmetric stretch. Laser catalogues list wavelengths and detector " +
    "data sheets list cutoffs in micrometres or band gaps in electronvolts.",
  inputs: { mode: "wn-to-wl", singleValue: 2349, wavelengthMin: 2500, wavelengthMax: 25000 },
  results: [["wavelength", 4], "energy", "frequency"],
  steps(c) {
    return [
      `λ = 1/ν̃: 2349 cm⁻¹ is a vacuum wavelength of ${c.output("wavelength", 4)}, or ${c.value(c.out("wavelength") / 1000, "µm")}.`,
      `The photon energy is ${c.output("energy")}. A detector needs a band gap below that, so InSb works and InGaAs does not.`,
      `A mid-infrared spectrometer covering 2.5 to 25 µm spans ${c.output("rangeWavenumberHigh", 4)} down to ` +
        `${c.output("rangeWavenumberLow")}, so the band is well inside its range.`,
    ];
  },
  check(c) {
    const energy = (h * C) / (c.out("wavelength") * 1e-9) / eV;
    const product = (c.out("frequency") * c.out("wavelength")) / 1000;
    return {
      text:
        `From the wavelength, hc/λ = ${c.value(energy, "eV")}. Frequency times wavelength is ${c.value(product, "THz µm", 6)}, the speed of ` +
        "light.",
      pass: Math.abs(energy / c.out("energy") - 1) < 1e-9 && Math.abs((product * 1e6) / C - 1) < 1e-9,
    };
  },
});
