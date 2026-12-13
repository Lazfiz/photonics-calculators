import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/bessel-beam",
  title: "A Bessel beam from an axicon at 532 nm",
  scenario:
    "A 532 nm beam of 2.5 mm radius goes through an axicon that bends it into a cone of 0.02 rad half-angle. How " +
    "narrow is the central spot, and over what length does it stay that narrow?",
  inputs: { wavelength: 532, alpha: 0.02, R: 2.5 },
  results: ["coreRadius", "coreFwhm", "maxDistance", "gaussianRayleighRange"],
  steps(c) {
    return [
      `The plane waves of the cone interfere into a J₀ pattern with radial wavenumber k_r = (2π/λ) sin θ = ` +
        `${c.output("radialWavenumber")}.`,
      `The first dark ring of J₀ sits at 2.405/k_r = ${c.output("coreRadius")}, and the central spot is ` +
        `${c.output("coreFwhm")} wide at half maximum.`,
      `The cones overlap up to z_max = R/tan θ = ${c.output("maxDistance")}. A Gaussian focus of the same size would ` +
        `spread within a Rayleigh range of ${c.output("gaussianRayleighRange")}. The price is the ` +
        `${c.output("rings", 3)} rings, which together carry far more power than the core.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const theta = c.inputs.alpha as number;
    const kr = ((2 * Math.PI) / lambda) * Math.sin(theta);
    const r0 = (2.404825557695773 / kr) * 1e6;
    const z = (c.inputs.R as number) / Math.tan(theta);
    return {
      text:
        `k_r = 2π sin(0.02)/532 nm = ${c.value(kr, "1/m", 5)}, so 2.4048/k_r = ${c.value(r0, "µm", 5)}; ` +
        `2.5 mm/tan(0.02) = ${c.value(z, "mm", 5)}.`,
      pass: Math.abs(r0 / c.out("coreRadius") - 1) < 1e-9 && Math.abs(z / c.out("maxDistance") - 1) < 1e-9,
    };
  },
});
