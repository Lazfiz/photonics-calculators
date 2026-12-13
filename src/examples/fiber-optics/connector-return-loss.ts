import { defineExample } from "../types";

const DEG = Math.PI / 180;

export default defineExample({
  href: "/fiber-optics/connector-return-loss",
  title: "Return loss of an 8° APC connector at 1310 nm",
  scenario:
    "A single-mode fibre (effective index 1.4677, mode field diameter 9.2 µm at 1310 nm) ends in an open APC " +
    "connector with an 8° polish. How much light reflects back into the fibre, compared with a flat end?",
  inputs: { n1: 1.4677, n2: 1, angle: 8, mfd: 9.2, wavelength: 1310 },
  results: ["flatReturnLoss", "returnLoss", "reflectance"],
  steps(c) {
    return [
      `A flat glass-to-air end reflects ((n − 1)/(n + 1))² of the light straight back into the core, a return loss ` +
        `of ${c.output("flatReturnLoss")}.`,
      "Tilting the face by 8° sends the reflection back at 16° to the axis, well outside the core's acceptance. " +
        "Only the overlap of that tilted beam with the fibre mode couples back.",
      `That overlap falls as a Gaussian in the tilt, so the reflectance into the mode drops to ` +
        `${c.output("reflectance")}, a return loss of ${c.output("returnLoss")}. In practice scratches and dirt set ` +
        "the limit well before that.",
    ];
  },
  check(c) {
    const n1 = c.inputs.n1 as number;
    const n2 = c.inputs.n2 as number;
    const ti = (c.inputs.angle as number) * DEG;
    const tt = Math.asin((n1 / n2) * Math.sin(ti));
    const rs = (n1 * Math.cos(ti) - n2 * Math.cos(tt)) / (n1 * Math.cos(ti) + n2 * Math.cos(tt));
    const rp = (n2 * Math.cos(ti) - n1 * Math.cos(tt)) / (n2 * Math.cos(ti) + n1 * Math.cos(tt));
    const w = ((c.inputs.mfd as number) / 2) * 1e-6;
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const tilt = Math.exp(-(((2 * Math.PI * n1 * w * ti) / lambda) ** 2));
    const R = ((rs * rs + rp * rp) / 2) * tilt;
    return {
      text:
        `Fresnel at 8° gives (R_s + R_p)/2 = ${c.value((rs * rs + rp * rp) / 2, "", 4)}, and the tilt factor ` +
        `exp(−(2π n w θ/λ)²) = ${c.value(tilt, "", 4)}; the product is ${c.value(R, "", 4)}, or ` +
        `${c.value(-10 * Math.log10(R), "dB", 4)}.`,
      pass: Math.abs(R / c.out("reflectance") - 1) < 1e-6,
    };
  },
});
