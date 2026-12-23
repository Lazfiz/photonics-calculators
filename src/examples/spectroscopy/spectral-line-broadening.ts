import { c as c0, k_B, m_u } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/spectral-line-broadening",
  title: "Width of the rubidium line in a room-temperature cell",
  scenario:
    "A diode laser is to be locked to rubidium vapour at 780 nm. The cell holds no buffer gas and sits at 300 K. The natural width is about " +
    "6 MHz, 0.0002 cm⁻¹. Libbrecht and Libbrecht (Am. J. Phys. 74, 1055, 2006) print the Doppler width for this case.",
  inputs: { mode: "gas", centerWl: 780, temperature: 300, molecularMass: 85.47, pressure: 0, naturalWidth: 0.0002 },
  results: ["gaussianFwhm", "lorentzianFwhm", "voigtFwhm"],
  steps(c) {
    const MHz = (key: string) => c.value((c.out(key) * 100 * c0) / 1e6, "MHz");
    return [
      `The thermal motion of the atoms spreads the line to ${c.output("gaussianFwhm")}, or ${MHz("gaussianFwhm")}, at half maximum.`,
      `The natural width is ${c.value(c.out("gaussianFwhm") / c.out("lorentzianFwhm"), "", 2)} times smaller. Together they give ${MHz("voigtFwhm")}: the atoms' motion decides.`,
      "Cooling the cell helps little, since the width falls only as √T. Two opposed beams of the same laser (saturated absorption) pick out the atoms " +
        "at rest and bring back the narrow line, which is what the laser is locked to.",
    ];
  },
  check(c) {
    const sigma = Math.sqrt((k_B * 300) / (85.47 * m_u));
    const halfWidth = (sigma * Math.SQRT2) / 780e-9 / 1e9;
    const page = (c.out("gaussianFwhm") * 100 * c0 / 1e9) / (2 * Math.sqrt(Math.LN2));
    return {
      text:
        `The paper prints 0.31 GHz, counted from the centre to 1/e. The page's width converts to ${c.value(page, "GHz")}. The atoms' speed says the same: ` +
        `the most probable speed of ${c.value(sigma * Math.SQRT2, "m/s")} divided by 780 nm is ${c.value(halfWidth, "GHz")}.`,
      pass: Math.abs(page - 0.31) < 0.005 && Math.abs(halfWidth / page - 1) < 1e-4,
    };
  },
});
