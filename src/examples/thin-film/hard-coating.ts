import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/hard-coating",
  title: "Diamond-like carbon on a germanium window",
  scenario:
    "The germanium window of a mid-infrared camera faces sand and rain. A layer of diamond-like carbon should protect it and reduce reflections at 4 µm. " +
    "Such layers carry a strong compressive stress, taken here as 1000 MPa. Does the layer hold, and does the window stay flat?",
  inputs: { nCoat: 2, nSub: 4, designWl: 4000, thickness: 480, stressMPa: -1000, Ef: 150, nuF: 0.25, toughness: 5, Es: 103, nuS: 0.28, tSub: 3, diam: 50 },
  results: ["R0", "bare", "bow", "delaminationThickness"],
  steps(c) {
    return [
      `Bare germanium reflects ${c.output("bare")} at each face. With 480 nm of carbon it is ${c.output("R0")}. An index of 2 on germanium with 4 is the ideal match.`,
      `A quarter wave would be 500 nm. The thinner layer costs almost nothing in reflection.`,
      `The stressed layer holds ${c.output("energy")} of elastic energy. The bond is taken to withstand 5 J/m², so the layer could grow to ${c.output("delaminationThickness")} before it peels.`,
      `It bends the window by ${c.value(Math.abs(c.out("bow")), "µm")}, less than a fifth of the wavelength. Stress and bond strength depend on the process and should be measured on a sample.`,
    ];
  },
  check(c) {
    const force = 1e9 * 480e-9, curvature = (6 * force * (1 - 0.28)) / (103e9 * 3e-3 ** 2), bow = (curvature * 0.025 ** 2) / 2;
    const energy = ((1 - 0.25) * 1e9 ** 2 * 480e-9) / 150e9;
    return {
      text:
        `Stoney's formula by hand: 6σt(1 − ν)/(E·h²) = ${c.value(curvature, "1/m")}, and over a radius of 25 mm that bends the window by ${c.value(bow * 1e6, "µm")}. ` +
        `The energy (1 − ν)σ²t/E is ${c.value(energy, "J/m²")}, half of what the bond withstands.`,
      pass: Math.abs((bow * 1e6) / Math.abs(c.out("bow")) - 1) < 1e-3 && Math.abs(energy / c.out("energy") - 1) < 1e-9 && energy < 5,
    };
  },
});
