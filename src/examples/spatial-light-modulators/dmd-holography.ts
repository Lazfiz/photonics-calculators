import { defineExample } from "../types";

export default defineExample({
  href: "/spatial-light-modulators/dmd-holography",
  title: "Lee holograms on a DLP7000 for 633 nm beam shaping",
  scenario:
    "A DLP7000 (13.68 µm mirrors, 1024 × 768) shapes the phase and amplitude of a 633 nm beam with binary Lee " +
    "holograms. A carrier period of 4 mirrors separates the first order, which an iris picks out in the focal plane " +
    "of a 300 mm lens. The user needs the iris position and size, the light left, and the refresh rate.",
  inputs: {
    method: "lee-parallel", wavelength: 633, pitch: 13.68, focal: 300, columns: 1024, rows: 768, period: 4, rate: 32552,
  },
  results: ["carrierPeriod", "apertureX", "apertureRadius", "efficiency"],
  steps(c) {
    return [
      `The carrier grating has a period of p d = ${c.output("carrierPeriod")}. Its first order lands λf₁/(p d) from the ` +
        `zero order: the iris goes at ${c.output("apertureX")} along x.`,
      `The iris can be up to ${c.output("apertureRadius")} in radius before it lets in the zero order or the second ` +
        `order. It then passes target patterns with periods down to ${c.output("finestPeriod", 1)}.`,
      `Binary amplitude and the pixel envelope leave ${c.output("efficiency")} of the light in the filtered order. ` +
        "The method trades light for full complex control.",
      `Each hologram is one binary pattern, so it refreshes at ${c.output("hologramRate")}.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const f = (c.inputs.focal as number) * 1e-3;
    const pd = (c.inputs.period as number) * (c.inputs.pitch as number) * 1e-6;
    const x = ((lambda * f) / pd) * 1e3;
    return {
      text:
        `633 nm × 300 mm / ${c.output("carrierPeriod")} = ${c.value(x, "mm")}, the iris distance (the sign only gives the ` +
        `side). The aperture radius is half of it, so the zero order and the second order stay outside.`,
      pass: Math.abs(x / Math.abs(c.out("apertureX")) - 1) < 1e-9 && Math.abs(c.out("apertureRadius") / x - 0.5) < 1e-9,
    };
  },
});
