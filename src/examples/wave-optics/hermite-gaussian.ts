import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/hermite-gaussian",
  title: "Laser that slipped into the TEM₁₀ mode",
  scenario:
    "A 1064 nm laser of 1 W has a waist radius of 200 µm. After a mirror was touched, the beam shows two lobes side by side. " +
    "A lens stands 50 cm behind the waist. How large is the beam there, and what is lost?",
  inputs: { family: "hg", wavelength: 1064, waist: 200, z: 500, power: 1000, m: 1, n: 0 },
  results: ["secondMomentRadiusX", "secondMomentRadiusY", "m2x", "peakIntensity"],
  steps(c) {
    return [
      `Two lobes mean the TEM₁₀ mode. In the fundamental mode the radius at the lens would be ${c.output("beamRadius")}.`,
      `Across the lobes the beam is now wider, ${c.output("secondMomentRadiusX")}. In the other direction it stays at ${c.output("secondMomentRadiusY")}.`,
      `M² is ${c.output("m2x")} in that direction. Behind the same lens the focus becomes √3 times wider than that of the fundamental mode, although the lens is filled better.`,
      `The peak intensity at the lens is ${c.output("peakIntensity")}, and on the axis it is zero. A small tilt of the end mirror usually brings the fundamental mode back.`,
    ];
  },
  check(c) {
    const w = c.out("beamRadius") * 1e-4;
    const gauss = 2 / (Math.PI * w * w);
    const lobe = (2 / Math.E) * gauss;
    return {
      text:
        `At the same power, the fundamental mode would peak at 2P/(πw²) = ${c.value(gauss, "W/cm²")}. The lobes of TEM₁₀ lie at w/√2 and reach 2/e of that, ` +
        `${c.value(lobe, "W/cm²")}. The width grows by √3 to ${c.value(Math.sqrt(3) * c.out("beamRadius"), "µm")}.`,
      pass: Math.abs(lobe / c.out("peakIntensity") - 1) < 0.005 && Math.abs((Math.sqrt(3) * c.out("beamRadius")) / c.out("secondMomentRadiusX") - 1) < 1e-6,
    };
  },
});
