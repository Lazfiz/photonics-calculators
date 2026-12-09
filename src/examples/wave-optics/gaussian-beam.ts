import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/gaussian-beam",
  title: "Collimated Nd:YAG beam across a 2 m bench",
  scenario:
    "A 1064 nm laser leaves its collimator with a 0.5 mm waist radius (1/e²) at the output. The next optic sits 2 m " +
    "down the bench, and its clear aperture has to fit the beam there.",
  inputs: { wavelength: 1064, waist: 500, z: 2000 },
  results: ["beamRadius", "rayleighRange", "divergence", "wavefrontRadius"],
  steps(c) {
    return [
      `Rayleigh range z_R = π w₀² / λ = π × (${c.input("waist")})² / ${c.input("wavelength")} = ${c.output("rayleighRange")}. ` +
        "Within z_R of the waist the beam stays nearly collimated.",
      `Far-field half-angle divergence θ = λ / (π w₀) = ${c.output("divergence")}.`,
      `At z = ${c.input("z")} the radius is w(z) = w₀ √(1 + (z/z_R)²) = ${c.output("beamRadius")}, so the beam is ` +
        `${c.value(2 * c.out("beamRadius") / 1000, "mm")} across at 1/e².`,
      `The wavefront there is curved with R(z) = z (1 + (z_R/z)²) = ${c.output("wavefrontRadius")}.`,
    ];
  },
  check(c) {
    const farField = (c.out("divergence") * 1e-3) * (c.inputs.z as number) * 1e3; // µm
    const ratio = c.out("beamRadius") / farField;
    return {
      text:
        `2 m is ${c.value((c.inputs.z as number) / c.out("rayleighRange"), "", 2)} Rayleigh ranges, well into the far ` +
        `field, so the straight-line estimate θz = ${c.value(farField, "µm")} should come close. The exact ` +
        `${c.output("beamRadius")} is ${c.value((ratio - 1) * 100, "%", 2)} larger: the waist's own size still shows.`,
      pass: ratio > 1 && ratio < 1.1,
    };
  },
});
