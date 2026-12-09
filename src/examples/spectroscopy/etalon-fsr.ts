import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/etalon-fsr",
  title: "Solid fused-silica etalon for a 1064 nm laser",
  scenario:
    "An intracavity etalon is meant to force a 1064 nm laser onto one longitudinal mode. It is a 5 mm thick fused-silica " +
    "plate (n = 1.4496) with 90 % reflective coatings, used at normal incidence.",
  inputs: { n: 1.4496, d: 5000, theta: 0, R: 0.9, wavelength: 1064 },
  results: ["fsrFrequency", "fsrWavelength", "finesse", "fwhmFrequency"],
  steps(c) {
    return [
      `Neighbouring transmission peaks are one round trip apart in frequency: FSR = c / (2 n d) = ` +
        `${c.output("fsrFrequency")}. In wavelength that is λ² / (2 n d) = ${c.output("fsrWavelength")}.`,
      `With R = ${c.input("R")} the reflecting finesse is F = π√R / (1 − R) = ${c.output("finesse")}.`,
      `Each peak is FSR / F = ${c.output("fwhmFrequency")} wide (FWHM).`,
    ];
  },
  check(c) {
    const viaOrder = c.out("order") * c.out("finesse");
    const viaWidth = (c.inputs.wavelength as number) / (c.out("fsrWavelength") / c.out("finesse"));
    return {
      text:
        `Two routes to the resolving power must agree: the order 2nd/λ = ${c.output("order")} times the finesse gives ` +
        `${c.value(viaOrder, "")}, and λ over the peak width λ/(FSR_λ/F) gives ${c.value(viaWidth, "")}.`,
      pass: Math.abs(viaOrder / viaWidth - 1) < 1e-9,
    };
  },
});
