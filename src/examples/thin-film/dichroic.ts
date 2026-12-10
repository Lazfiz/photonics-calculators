import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/dichroic",
  title: "A 633 nm quarter-wave mirror used at 45°",
  scenario:
    "A 14-layer TiO₂/SiO₂ quarter-wave stack (n_H 2.35, n_L 1.45, 7 pairs on glass) is designed for 633 nm at normal " +
    "incidence. It is then mounted at 45° as a fold mirror for a HeNe laser.",
  inputs: { nH: 2.35, nL: 1.45, nSub: 1.52, nInc: 1, numPairs: 7, designWl: 633, aoi: 45 },
  results: ["centre", "reflectanceS", "reflectanceP"],
  steps(c) {
    return [
      `Inside the layers the light travels at smaller angles: cos θ_H = ${c.output("cosH")} and cos θ_L = ` +
        `${c.output("cosL")}.`,
      "Each layer's phase thickness scales with cos θ, so the layers act thinner and the stop band moves to shorter " +
        `wavelengths: its centre is now ${c.output("centre")}.`,
      `633 nm is still inside the stop band: s-polarized light reflects ${c.output("reflectanceS")}, p-polarized ` +
        `${c.output("reflectanceP")}. The p band is narrower, so p loses first as the angle grows.`,
    ];
  },
  check(c) {
    const centre = ((c.inputs.designWl as number) * (c.out("cosH") + c.out("cosL"))) / 2;
    return {
      text:
        `For equal quarter-wave layers the centre moves to λ₀ (cos θ_H + cos θ_L)/2 = ${c.value(centre, "nm")}, and ` +
        "p reflects less than s, as at any oblique angle.",
      pass: Math.abs(centre / c.out("centre") - 1) < 1e-9 && c.out("reflectanceP") < c.out("reflectanceS"),
    };
  },
});
