import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/side-polished",
  title: "A 50:50 coupler from two polished fibres",
  scenario:
    "Two standard fibres lie in curved grooves of glass blocks with a radius of 25 cm. Both are polished until 1.95 µm of cladding are left over the core, then put face to face with index oil between them. " +
    "How is 1550 nm light shared between the fibres?",
  inputs: { remainingClad: 1.95, wavelength: 1550, n_overlay: 1.444, blockRadius: 25 },
  results: ["powerBeyondFace", "kappa0", "effectiveLength", "coupled"],
  steps(c) {
    return [
      `The mode reaches past the polished face with ${c.output("powerBeyondFace")} of its power. There it meets the other fibre.`,
      `At the closest point the coupling is ${c.output("kappa0")}. The fibres curve away from each other, so it acts over only ${c.output("effectiveLength")}.`,
      `In that length ${c.output("coupled")} of the light changes over. That is close to an even split.`,
      "The split depends strongly on the depth of the polish. Fine adjustment is done by sliding one block sideways, which increases the distance of the cores. The oil must have the index of the cladding.",
    ];
  },
  check(c) {
    const angle = c.out("kappa0") * c.out("effectiveLength") * 1e-3;
    const length = Math.sqrt(Math.PI * 0.25 * c.out("decayLength") * 1e-6);
    return {
      text:
        `The coupled share is sin²(κ₀L) = sin²(${c.value(angle, "")}) = ${c.value(100 * Math.sin(angle) ** 2, "%")}. ` +
        `If the field fell off as a plain exponential, the length would be √(πR·a/W) = ${c.value(length * 1e3, "mm")}, within a few percent of the exact value.`,
      pass: Math.abs((100 * Math.sin(angle) ** 2) / c.out("coupled") - 1) < 1e-3 && Math.abs((length * 1e3) / c.out("effectiveLength") - 1) < 0.08,
    };
  },
});
