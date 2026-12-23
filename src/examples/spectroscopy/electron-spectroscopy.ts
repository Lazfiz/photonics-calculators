import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/electron-spectroscopy",
  title: "Tilting a silicon wafer to see only its surface",
  scenario:
    "Photoelectrons from the silicon 2p level, 99.3 eV below the Fermi level, are measured with aluminium Kα X-rays of 1486.6 eV. The wafer is tilted so that electrons leaving at 60° are counted. " +
    "How deep does the measurement look?",
  inputs: { material: "si", bindingEnergy: 99.3, angle: 60 },
  results: [["kineticEnergy", 5], "imfp", "depth95", "top1nm"],
  steps(c) {
    return [
      `The electrons leave with hν − E_B − φ = ${c.output("kineticEnergy", 5)}.`,
      `At that energy they travel ${c.output("imfp")} in silicon on average before they lose energy.`,
      `At 60° they cross twice the material for the same depth. So 95 % of the signal comes from the top 3λ cos θ = ${c.output("depth95")}.`,
      `The first nanometre alone contributes ${c.output("top1nm")}. At normal emission it would be ${c.value(100 * (1 - Math.exp(-1 / c.out("imfp"))), "%")}, so the tilt brings out thin films such as the native oxide.`,
    ];
  },
  check(c) {
    const lambda = c.out("imfp") * 0.5;
    const top = 100 * (1 - Math.exp(-1 / lambda));
    const deep = 100 * (1 - Math.exp(-c.out("depth95") / lambda));
    return {
      text:
        `The signal falls by e every λ cos 60° = ${c.value(lambda, "nm")}. The top nanometre then holds 1 − e^(−1/λ cos θ) = ${c.value(top, "%")} and three such lengths ${c.value(deep, "%")}. ` +
        "The X-rays themselves reach micrometres deep; only the electrons limit the depth.",
      pass: Math.abs(top / c.out("top1nm") - 1) < 1e-6 && Math.abs(deep - 95) < 0.1,
    };
  },
});
