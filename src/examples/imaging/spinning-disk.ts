import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/spinning-disk",
  title: "Pinhole size for a 100×/1.4 oil objective on a spinning disk",
  scenario:
    "A spinning-disk microscope images green fluorescence at 525 nm with a 100×/1.4 oil objective. The disk has 50 µm pinholes 250 µm apart, and the camera exposes for 50 ms. " +
    "Do the pinholes suit this objective, and how much background gets through?",
  inputs: { na: 1.4, wavelength: 525, n: 1.515, magnification: 100, cameraExposure: 50 },
  results: ["pinholeAU", "throughput", "diskSection", "floor", "illuminated"],
  steps(c) {
    return [
      `The Airy disk is ${c.output("airyObject")} wide at the sample, so at 100× it nearly matches the 50 µm pinhole: ${c.output("pinholeAU")}.`,
      `The pinhole passes ${c.output("throughput")} of the light from the focus and limits the optical section to ${c.output("diskSection")}.`,
      `Light from far outside the focus still leaks through the neighbouring pinholes. It never falls below ${c.output("floor")}, which is what thick, bright samples suffer from.`,
      `The disk is mostly closed, so each point is lit for only ${c.output("illuminated")} of the 50 ms. The exposure covers ${c.output("scansPerExposure", 2)} full scans, so stripes average out.`,
    ];
  },
  check(c) {
    const airy = (1.22 * 0.525) / 1.4;
    const open = (Math.PI / 4) * (50 / 250) ** 2;
    return {
      text:
        `1.22λ/NA is ${c.value(airy, "µm")}, or ${c.value(airy * 100, "µm")} at the disk; 50 µm is ${c.value(50 / (airy * 100), "")} times that. One 50 µm hole per ` +
        `250 µm square leaves ${c.value(100 * open, "%")} of the disk open, and that share of 50 ms is ${c.value(50 * open, "ms")}.`,
      pass: Math.abs(50 / (airy * 100) / c.out("pinholeAU") - 1) < 1e-6 && Math.abs((50 * open) / c.out("illuminated") - 1) < 1e-6,
    };
  },
});
