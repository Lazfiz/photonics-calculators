import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/absorption-depth",
  title: "How deep 850 nm light goes into silicon",
  scenario:
    "An 850 nm VCSEL link uses a silicon photodiode with a 20 µm thick absorbing layer. How deep does the light go, " +
    "and what fraction of it does the layer absorb?",
  inputs: { material: "silicon", wavelength: 850, thickness: 20 },
  results: ["alpha", "delta", "d90", "absorbed"],
  steps(c) {
    return [
      `Silicon has an indirect band gap, so at 850 nm it absorbs weakly: α = ${c.output("alpha")}.`,
      `The intensity falls by 1/e every δ = 1/α = ${c.output("delta")}, and absorbing 90 % takes ln 10 × δ = ` +
        `${c.output("d90")}.`,
      `The 20 µm layer is only about one absorption depth thick, so it takes up ${c.output("absorbed")} of the light ` +
        "that enters it. The rest goes deeper into the substrate, where slow diffusing carriers make the response " +
        "slower. This is why fast 850 nm receivers often use GaAs.",
    ];
  },
  check(c) {
    const delta = 1e4 / c.out("alpha");
    const d = c.inputs.thickness as number;
    const absorbed = (1 - Math.exp(-d / delta)) * 100;
    return {
      text:
        `1/(${c.output("alpha")}) = ${c.value(delta, "µm", 4)}, ln 10 × δ = ${c.value(Math.LN10 * delta, "µm", 4)}, and ` +
        `1 − e^(−20/${c.value(delta, "", 4)}) = ${c.value(absorbed, "%", 4)}.`,
      pass:
        Math.abs(delta / c.out("delta") - 1) < 1e-9 &&
        Math.abs((Math.LN10 * delta) / c.out("d90") - 1) < 1e-9 &&
        Math.abs(absorbed / c.out("absorbed") - 1) < 1e-9,
    };
  },
});
