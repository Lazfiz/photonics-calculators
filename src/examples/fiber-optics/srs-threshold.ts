import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/srs-threshold",
  title: "Raman limit of a 20 m delivery fibre for a kilowatt laser",
  scenario:
    "A continuous fibre laser at 1070 nm sends its light through 20 m of passive delivery fibre with an effective area of 240 µm². " +
    "Above some power, Raman scattering moves the light to a longer wavelength. Does 1.5 kW stay below that?",
  inputs: { wavelength: 1070, fiberLength: 0.02, effectiveArea: 240, loss: 1, ramanGain: 9.35e-14 },
  results: ["thresholdCopolarized", "thresholdStandard", "stokesWavelength"],
  steps(c) {
    return [
      `The peak Raman gain falls as 1/λ and is ${c.output("ramanGainAtPump")} at 1070 nm. Loss hardly matters over 20 m: the effective length is ` +
        `${c.value(c.out("effectiveLength") * 1e3, "m")}.`,
      `The threshold 16A/(g·L) is ${c.value(c.out("thresholdCopolarized") / 1e3, "kW")} when the light keeps its polarization, and twice that, ` +
        `${c.value(c.out("thresholdStandard") / 1e3, "kW")}, when the polarization scrambles.`,
      `So 1.5 kW stays below both. The first sign of trouble would be light at ${c.output("stokesWavelength", 4)}.`,
      "The estimate assumes noise as the only seed. Light at the shifted wavelength from the laser itself, or reflected by the workpiece, lowers the limit.",
    ];
  },
  check(c) {
    const exponent = (9.35e-14 * c.out("thresholdCopolarized") * c.out("effectiveLength") * 1e3) / 240e-12;
    const shift = 13.2e12 / (100 * c0); // cm⁻¹
    const stokes = 1e7 / (1e7 / 1070 - shift);
    return {
      text:
        `At the lower threshold the Raman gain is e^${c.value(exponent, "")}, about ${c.value(Math.exp(exponent), "", 1)}: noise photons grow into real power. The shift of ` +
        `13.2 THz is ${c.value(shift, "cm⁻¹")}, which puts the new light at ${c.value(stokes, "nm", 4)}.`,
      pass: Math.abs(exponent - 16) < 0.01 && Math.abs(stokes / c.out("stokesWavelength") - 1) < 1e-6 && c.out("thresholdCopolarized") > 1500,
    };
  },
});
