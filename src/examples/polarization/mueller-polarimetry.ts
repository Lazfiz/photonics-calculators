import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/mueller-polarimetry",
  title: "A quarter-wave plate that is 5° off",
  scenario:
    "Circular light for an ellipsometer comes from a horizontal polarizer and a quarter-wave plate at 45°. The plate was made for another wavelength and delays by 85° instead of 90°. " +
    "How round is the light?",
  inputs: { s0: 1, s1: 1, s2: 0, s3: 0, element1: "retarder", param1: 85, axis1: 45, element2: "rotator", param2: 0, analyzerAngle: 0 },
  results: ["out1", "out3", "dop", "analyzed"],
  steps(c) {
    return [
      `The light leaves the plate with S₃ = ${c.output("out3")}. Perfect circular light would have 1.`,
      `The missing part has not become unpolarized: the degree of polarization is still ${c.output("dop")}. It shows as linear light, S₁ = ${c.output("out1")}.`,
      `Behind an analyzer at 0° the intensity is ${c.output("analyzed")} and not 0.5. At 90° it is ${c.value(1 - c.out("analyzed"), "")}. Turning the analyzer makes the signal swing by ±${c.value(100 * c.out("out1"), "%", 2)}.`,
      "S₃ alone looks harmless at 0.4 % below 1. The analyzer test reveals the error far better, which is why it is used for adjustment. The second element of the page is left without effect here.",
    ];
  },
  check(c) {
    // Jones: horizontal light split on the axes at ±45°, one half delayed by 85°.
    const d = (85 * Math.PI) / 180, xr = (1 + Math.cos(d)) / 2, xi = Math.sin(d) / 2;
    const horizontal = xr * xr + xi * xi;
    return {
      text:
        `With amplitudes instead of Stokes values: the horizontal field is (1 + e^(iδ))/2, and its square is cos²(δ/2) = ${c.value(horizontal, "")} for δ = 85°. ` +
        `S₁² + S₃² = ${c.value(c.out("out1") ** 2 + c.out("out3") ** 2, "")}, as it must be for fully polarized light.`,
      pass: Math.abs(horizontal / c.out("analyzed") - 1) < 1e-9 && Math.abs(c.out("out1") ** 2 + c.out("out3") ** 2 - 1) < 1e-9,
    };
  },
});
