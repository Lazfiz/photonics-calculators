import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/birefringence-fiber",
  title: "Birefringence from a 2 % elliptical core",
  scenario:
    "A single-mode fibre (n₁ = 1.468, n₂ = 1.463, 4.5 µm core radius) has a core that is 2 % elliptical, an axis " +
    "ratio of 0.98. How much birefringence does the shape alone cause at 1550 nm?",
  inputs: { coreIndex: 1.468, claddingIndex: 1.463, coreRadius: 4.5, ellipticity: 0.98, wavelength: 1550, stressB: 0 },
  results: ["V", "geometricB", "beatLength", "dgd"],
  steps(c) {
    return [
      `The fibre has NA = ${c.output("NA")} and V = ${c.output("V")}: single-mode, with the mode spreading well into ` +
        "the cladding.",
      `The 2 % ellipticity splits the two polarizations by B = ${c.output("geometricB")}, so they beat every ` +
        `${c.output("beatLength")}.`,
      `The group birefringence gives a differential group delay of ${c.output("dgd")}. A PM fibre with ` +
        `B = 4 × 10⁻⁴ is about ${Math.round(4e-6 / c.out("geometricB")) * 100} times more birefringent, which is why a slightly ` +
        "oval core doesn't hold the polarization.",
    ];
  },
  check(c) {
    const n1 = c.inputs.coreIndex as number, n2 = c.inputs.claddingIndex as number;
    const NA = Math.sqrt(n1 * n1 - n2 * n2);
    const V = (2 * Math.PI * (c.inputs.coreRadius as number) * NA) / ((c.inputs.wavelength as number) / 1000);
    const LB = ((c.inputs.wavelength as number) * 1e-9) / c.out("geometricB") * 1000;
    return {
      text:
        `NA = √(1.468² − 1.463²) = ${c.value(NA, "", 4)}, V = 2πa NA/λ = ${c.value(V, "", 4)}, and λ/B = ${c.value(LB, "mm")}.`,
      pass: Math.abs(V / c.out("V") - 1) < 1e-9 && Math.abs(LB / c.out("beatLength") - 1) < 1e-9,
    };
  },
});
