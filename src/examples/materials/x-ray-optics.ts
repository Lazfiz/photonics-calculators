import { hc_eV_nm } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/x-ray-optics",
  title: "Gold mirror for 10 keV X-rays",
  scenario:
    "A beamline mirror should reflect 10 keV X-rays. It carries 50 nm of gold with a density of 19.32 g/cm³. " +
    "X-rays reflect well only at grazing incidence. How small must the angle be, and is the layer thick enough?",
  inputs: { material: "Au", energy: 10, density: 19.32, thickness: 0.05 },
  results: ["delta", "beta", "thetaC", "attenuationLength"],
  steps(c) {
    return [
      `The index of gold for X-rays is slightly below 1, by δ = ${c.output("delta")}.`,
      `That gives total reflection from outside, up to an angle of √(2δ) = ${c.output("thetaC")}, or ${c.value((c.out("thetaC") * 0.18) / Math.PI, "°")}.`,
      `The mirror is set below that, for example at 5 mrad. A beam 1 mm high then covers ${c.value(1 / 5e-3, "mm")} of its length, which is why such mirrors are long.`,
      `Straight through, gold passes 1/e of the light after ${c.output("attenuationLength")}. Below the critical angle the wave enters the gold by only a few nanometres, so 50 nm are plenty.`,
    ];
  },
  check(c) {
    const lambda = hc_eV_nm / 10000;
    const theta = 5e-3;
    const depth = lambda / (4 * Math.PI * Math.sqrt(2 * c.out("delta") - theta ** 2));
    return {
      text:
        `The X-ray database at Berkeley (CXRO) lists δ = 2.991 × 10⁻⁵ and β = 2.208 × 10⁻⁶ for this density. At 5 mrad the intensity falls to 1/e within λ/(4π√(2δ − θ²)) = ${c.value(depth, "nm")}.`,
      pass: Math.abs(c.out("delta") / 2.99120929e-5 - 1) < 0.003 && Math.abs(c.out("beta") / 2.2081831e-6 - 1) < 0.005 && depth < 5,
    };
  },
});
