import { epsilon_0, hc_eV_nm } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/silicon-photodiode",
  title: "Silicon photodiode for a 900 nm sensor",
  scenario:
    "A light barrier at 900 nm uses a silicon photodiode of 5 mm² with a depletion layer 30 µm deep. The receiver has a 50 Ω input. " +
    "How much current does it give, and how fast is it?",
  inputs: { depletionWidth: 30, area: 5 },
  results: ["responsivity900", "qe900", "peakWavelength", "capacitance", "darkCurrent"],
  steps(c) {
    const rc = 1 / (2 * Math.PI * 50 * c.out("capacitance") * 1e-12);
    return [
      `At 900 nm the diode turns ${c.output("qe900")} of the photons into charge, which gives ${c.output("responsivity900")}. Its best wavelength is ${c.output("peakWavelength")}.`,
      `Silicon absorbs weakly here, so many electrons are created below the 30 µm and diffuse up to the junction. They arrive late and slow the last part of the pulse.`,
      `The junction has ${c.output("capacitance")}. With 50 Ω this allows ${c.value(rc / 1e6, "MHz")}, much more than a light barrier needs.`,
      `The dark current of ${c.value(c.out("darkCurrent") * 1e9, "nA")} at 20 °C equals the signal of about ${c.value((c.out("darkCurrent") * 1e9) / c.out("responsivity900"), "nW", 2)}. It roughly doubles with every 8 to 10 degrees.`,
    ];
  },
  check(c) {
    const responsivity = ((c.out("qe900") / 100) * 900) / hc_eV_nm;
    const capacitance = (11.7 * epsilon_0 * 5e-6) / 30e-6;
    return {
      text:
        `Perfect conversion at 900 nm would give λ/1240 = ${c.value(900 / hc_eV_nm, "A/W")}; ${c.output("qe900")} of that is ${c.value(responsivity, "A/W")}. ` +
        `A plate capacitor of 5 mm² with 30 µm of silicon has ${c.value(capacitance * 1e12, "pF")}.`,
      pass: Math.abs(responsivity / c.out("responsivity900") - 1) < 1e-3 && Math.abs((capacitance * 1e12) / c.out("capacitance") - 1) < 0.02,
    };
  },
});
