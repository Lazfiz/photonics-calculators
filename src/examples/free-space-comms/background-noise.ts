import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/background-noise",
  title: "Sunlit cloud behind a 1550 nm downlink",
  scenario:
    "A ground station receives 1 Gb/s at 1550 nm with a 25 cm telescope. Its field of view is 0.2 mrad and its filter 1 nm wide. " +
    "By day a sunlit cloud can drift behind the satellite. How much stray light does the detector see?",
  inputs: { scene: "sunlitCloud", rxFOV: 0.2, rxArea: 491 },
  results: ["radiance", "powerDbm", "photoelectronsPerBit"],
  steps(c) {
    return [
      `A sunlit cloud shines with ${c.output("radiance")} at 1550 nm.`,
      `The telescope sees a solid angle of ${c.output("solidAngle")}. Multiplied by its area, the 1 nm filter and the losses, ${c.output("powerDbm")} of cloud light reaches the detector.`,
      `That is ${c.output("photoelectronsPerBit")} photoelectrons per bit.`,
      "A receiver that needs tens of photons per bit does not notice this. A photon-counting link does, and it would use a narrower filter or a smaller field of view.",
    ];
  },
  check(c) {
    const area = Math.PI * 0.125 ** 2;
    const omega = Math.PI * 1e-4 ** 2;
    const power = c.out("radiance") * area * omega * 0.9 * 0.8;
    const electrons = ((power * 1550e-9) / (h * c0)) * 0.8 * 1e-9;
    return {
      text:
        `${c.value(area * 1e4, "cm²")} of aperture and a cone of 0.1 mrad half-angle collect ${c.value(power * 1e12, "pW")} after the losses. At 1550 nm this is ` +
        `${c.value((power * 1550e-9) / (h * c0) / 1e6, "photons per µs")}, and 80 % of them in 1 ns make ${c.value(electrons, "electrons")}.`,
      pass: Math.abs(electrons / c.out("photoelectronsPerBit") - 1) < 0.002,
    };
  },
});
