import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/conoscopic",
  title: "Two eyes in the interference figure",
  scenario:
    "A mineral plate, 30 µm thin, has the refractive indices 1.530, 1.680 and 1.685. Under the polarizing microscope an objective with NA 0.65 looks at its interference figure in yellow light. " +
    "Does the figure show both optic axes?",
  inputs: { crystal: "biaxial", nAlpha: 1.53, nBeta: 1.68, nGamma: 1.685, thickness: 30, na: 0.65, wavelength: 589 },
  results: ["twoV", "melatope", "orders", ["sign", 1]],
  steps(c) {
    return [
      `Two indices are nearly equal, so the two optic axes lie close together, ${c.output("twoV")} apart. The crystal is optically negative.`,
      `Outside the crystal each axis appears at a numerical aperture of ${c.output("melatope")}. The objective accepts 0.65, so both axes are inside the field.`,
      `Towards the edge the path difference grows to ${c.value(c.out("orders"), "wavelengths")}. That leaves room for one ring, not for more.`,
      `A plate three times as thick would reach ${c.value(3 * c.out("orders"), "wavelengths", 2)} and make the axes easier to find.`,
    ];
  },
  check(c) {
    // In the plane of nα and nγ one wave has nβ; the axis is where the other wave has it too. Bisection on the angle from nα.
    const n = (t: number) => 1 / Math.sqrt((Math.sin(t) / 1.53) ** 2 + (Math.cos(t) / 1.685) ** 2);
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (n(m) > 1.68) lo = m; else hi = m; }
    return {
      text:
        `Searching for the direction in which both waves have the index 1.680 finds it ${c.value((lo * 180) / Math.PI, "°")} from the plate normal, half of the angle between the axes. ` +
        `1.68 × sin ${c.value((lo * 180) / Math.PI, "°")} = ${c.value(1.68 * Math.sin(lo), "")}.`,
      pass: Math.abs((2 * lo * 180) / Math.PI / c.out("twoV") - 1) < 1e-6 && Math.abs((1.68 * Math.sin(lo)) / c.out("melatope") - 1) < 1e-6 && c.out("melatope") < 0.65,
    };
  },
});
