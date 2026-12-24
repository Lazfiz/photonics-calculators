import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/gires-tournois",
  title: "Dispersion mirror for a femtosecond laser",
  scenario:
    "A mode-locked laser at 800 nm should give pulses of about 200 fs. Its crystal and optics add 200 fs² per round trip, and soliton operation needs a negative sum. " +
    "One end mirror is replaced by a Gires–Tournois mirror: a 25 % front, 3.24 µm of silica and a full mirror behind it.",
  inputs: { reflectivity: 0.25, thickness: 3240, n: 1.45, wavelength: 800 },
  results: ["gdd", "groupDelay", "roundTripTime"],
  steps(c) {
    // sech² pulse: Δν·Δt = (2 ln(1 + √2)/π)² = 0.315, Δλ = Δν λ²/c.
    const width = ((((2 * Math.log(1 + Math.SQRT2)) / Math.PI) ** 2 / 200e-15) * 800e-9 ** 2 / c0) * 1e9;
    return [
      `Light circles in the spacer for ${c.output("roundTripTime")} per round trip. How long it stays depends on how close its wavelength is to resonance.`,
      `At 800 nm the slope of that delay gives ${c.output("gdd")}. With the 200 fs² of the laser, the sum per round trip is ${c.value(200 + c.out("gdd"), "fs²")}, which is negative as needed.`,
      "The value holds only near 800 nm. 20 nm of spacer thickness more or less already changes it by a factor of two, so the mirror is tuned by a slight tilt.",
      `A wavelength shift of 5 nm has the same effect. A soliton pulse of 200 fs is only ${c.value(width, "nm", 2)} wide and still fits, but shorter pulses need chirped mirrors.`,
    ];
  },
  check(c) {
    // Phase of a lossless reflector in front of a full mirror, differentiated twice by steps in frequency.
    const w0 = (2 * Math.PI * c0) / 800e-9, t0 = (2 * 1.45 * 3240e-9) / c0, r = 0.5;
    const phase = (w: number) => 2 * Math.atan(((1 - r) / (1 + r)) * Math.tan((w * t0) / 2));
    const h = 1e11;
    const gdd = ((phase(w0 + h) - 2 * phase(w0) + phase(w0 - h)) / h ** 2) * 1e30;
    const thinner = Math.abs(gdd);
    return {
      text:
        `The phase of the mirror is 2 arctan((1 − √R)/(1 + √R) · tan(ωt₀/2)). Taking its second difference in frequency numerically gives a size of ${c.value(thinner, "fs²")}.`,
      pass: Math.abs(thinner / Math.abs(c.out("gdd")) - 1) < 0.01 && c.out("gdd") < 0,
    };
  },
});
