import { hc_eV_nm, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/ingaas-parameters",
  title: "Standard InGaAs at 1550 nm, and where it stops",
  scenario:
    "A 1 mm photodiode (0.785 mm²) of standard InGaAs, with 53 % indium, runs at room temperature with 5 V of bias. How well does it see 1550 nm, and up to which " +
    "wavelength does it work? Hamamatsu's infrared detector note SD-12 prints a band gap of 0.73 eV and a cutoff of 1.7 µm.",
  inputs: { temperature: 300, indiumFraction: 0.53, thickness: 3, area: 0.785, biasVoltage: -5 },
  results: ["bandGap", "cutoff", "responsivity1550", "darkCurrent"],
  steps(c) {
    return [
      `The mix of 53 % indium has a band gap of ${c.output("bandGap")}. Photons with less energy than that pass through, which puts the cutoff at ${c.output("cutoff", 4)}.`,
      `A layer of 3 µm turns ${c.output("qe1550")} of the photons at 1550 nm into current, ${c.output("responsivity1550")}. At 1300 nm, farther from the cutoff, it is ${c.output("qe1300")}.`,
      `The dark current is ${c.value(c.out("darkCurrent") * 1e9, "nA")}. This value depends on the carrier lifetime, set here to the page's 100 µs; surface leakage of a real diode adds to it.`,
      "More indium moves the cutoff to longer wavelengths, at the price of a dark current that rises steeply.",
    ];
  },
  check(c) {
    const cutoff = hc_eV_nm / 0.73;
    const dark = q * 6.3e17 * 3e-6 * 0.785e-6 / 100e-6;
    return {
      text:
        `The printed 0.73 eV alone gives hc/E_g = ${c.value(cutoff, "nm", 4)}, the printed 1.7 µm; the page's values lie within ${c.value(100 * (1 - c.out("cutoff") / cutoff), "%", 1)} of it. The dark current is the charge ` +
        `q·n_i·volume over the lifetime, ${c.value(dark * 1e9, "nA")}.`,
      pass: Math.abs(c.out("bandGap") - 0.73) < 0.01 && Math.abs(c.out("cutoff") - 1700) < 50 && Math.abs(dark / c.out("darkCurrent") - 1) < 1e-3,
    };
  },
});
