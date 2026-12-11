import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/pointing-loss",
  title: "Pointing jitter on a 1 km link with a narrow beam",
  scenario:
    "A 1 km link at 1550 nm uses a 1 cm beam waist, aimed at a 10 cm receiver. The mount on a rooftop sways by 10 µrad " +
    "rms per axis. How much does the jitter cost, and how much the beam's own spread?",
  inputs: { wavelength: 1550, txBeamWaist: 1, jitterRMS: 10, misalign: 0, rxAperture: 10, range: 1 },
  results: ["beamRadius", "geometricLoss", "pointingLoss", "totalLoss"],
  steps(c) {
    return [
      `The beam diverges at λ/(πw₀) = ${c.output("divergence")} and is ${c.output("beamRadius")} in radius at 1 km.`,
      `Even perfectly aimed, the 10 cm aperture catches ${c.output("alignedCapture")}: a geometric loss of ` +
        `${c.output("geometricLoss")}.`,
      `The jitter moves the beam ${c.output("jitter")} rms per axis at the receiver. Averaged over it, the capture falls ` +
        `to ${c.output("meanCapture")}, a pointing loss of ${c.output("pointingLoss")}.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const w0 = (c.inputs.txBeamWaist as number) * 1e-2;
    const z = (c.inputs.range as number) * 1e3;
    const zR = (Math.PI * w0 * w0) / lambda;
    const w = w0 * Math.sqrt(1 + (z / zR) ** 2) * 100;
    const jitter = (c.inputs.jitterRMS as number) * 1e-6 * z * 100;
    return {
      text:
        `w(z) = w₀√(1 + (z/z_R)²) with z_R = ${c.value(zR, "m")} gives ${c.value(w, "cm")}, and 10 µrad × 1 km = ` +
        `${c.value(jitter, "cm")}. The losses add: ${c.output("geometricLoss")} + ${c.output("pointingLoss")} = ${c.output("totalLoss")}.`,
      pass: Math.abs(w / c.out("beamRadius") - 1) < 1e-9 && Math.abs(jitter / c.out("jitter") - 1) < 1e-9 &&
        Math.abs(c.out("geometricLoss") + c.out("pointingLoss") - c.out("totalLoss")) < 1e-9,
    };
  },
});
