import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/coherent-raman",
  title: "Tuning two picosecond pulses to a 1576 cm⁻¹ band",
  scenario:
    "A coherent Raman microscope keeps its Stokes beam at 1031.2 nm and tunes the pump. A pump of 887 nm is meant to reach a band at 1576 cm⁻¹; " +
    "the three numbers are from Shi et al. (J. Phys. Chem. B 122, 9218, 2018). Both pulses last 6 ps, with 20 mW each at 80 MHz through a 1.05 NA objective.",
  inputs: { pumpWl: 887, wavenumber: 1576, pulseWidth: 6, na: 1.05, pumpPower: 20, stokesPower: 20 },
  results: [["stokesWavelength", 5], ["antiStokesWavelength", 4], "excitationBandwidth", "peakPowerPump"],
  steps(c) {
    return [
      `The Stokes light lies 1576 cm⁻¹ below the pump: 1/λ_S = 1/λ_p − Δν̃ gives ${c.output("stokesWavelength", 5)}.`,
      `The CARS signal lies the same distance above the pump, at ${c.output("antiStokesWavelength", 4)}. A short-pass filter separates it from both beams.`,
      `Two 6 ps pulses cover ${c.output("excitationBandwidth")} together. The band assumed here has a half width of ${c.input("linewidth")}, so the pulses are ` +
        "narrow enough to scan its shape.",
      `Each pulse peaks at ${c.output("peakPowerPump")}. Pulses of 2 ps would triple that and still fit the band.`,
    ];
  },
  check(c) {
    const shift = 1e7 / 887 - 1e7 / 1031.2;
    const each = 0.4413 / 6e-12 / (100 * c0);
    return {
      text:
        `The printed wavelengths, 887 and 1031.2 nm, are ${c.value(shift, "cm⁻¹", 5)} apart. A 6 ps Gaussian pulse is at least ${c.value(each, "cm⁻¹")} wide; two of them ` +
        `combine to √2 times that, ${c.value(each * Math.SQRT2, "cm⁻¹")}.`,
      pass: Math.abs(shift - 1576) < 1 && Math.abs(c.out("stokesWavelength") - 1031.2) < 0.2 && Math.abs((each * Math.SQRT2) / c.out("excitationBandwidth") - 1) < 1e-3,
    };
  },
});
