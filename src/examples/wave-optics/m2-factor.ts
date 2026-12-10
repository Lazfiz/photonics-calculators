import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/m2-factor",
  title: "Is this 1064 nm laser's M² under 2?",
  scenario:
    "A 1064 nm laser's spec sheet promises M² < 2. A beam profiler finds a second-moment waist radius of 0.8 mm, and a " +
    "far-field measurement a full divergence of 1.5 mrad.",
  inputs: { wavelength: 1064, w0: 0.8, theta: 1.5 },
  results: ["m2", "beamParameterProduct", "rayleighRange"],
  steps(c) {
    return [
      `M² = π w₀ θ/(2λ), with θ the full angle: π × ${c.input("w0")} × ${c.input("theta")}/(2 × ${c.input("wavelength")}) = ` +
        `${c.output("m2")}.`,
      `The beam parameter product is w₀ θ/2 = ${c.output("beamParameterProduct")}.`,
      `A perfect Gaussian with the same waist would diverge at ${c.output("tem00Divergence")}. This beam's Rayleigh range ` +
        `is π w₀²/(M²λ) = ${c.output("rayleighRange")}.`,
    ];
  },
  check(c) {
    const ratio = (c.inputs.theta as number) / c.out("tem00Divergence");
    const zR = (c.inputs.w0 as number) / ((c.inputs.theta as number) / 2) * 1e3;
    return {
      text:
        `M² is also the ratio of the divergences, ${c.input("theta")}/${c.output("tem00Divergence")} = ${c.value(ratio, "", 3)}, ` +
        `under 2 as promised. The Rayleigh range is also w₀/(θ/2) = ${c.value(zR, "mm")}.`,
      pass: Math.abs(ratio / c.out("m2") - 1) < 1e-9 && Math.abs(zR / c.out("rayleighRange") - 1) < 1e-9 && c.out("m2") < 2,
    };
  },
});
