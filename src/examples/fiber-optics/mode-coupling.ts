import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/mode-coupling",
  title: "Half and half from two waveguides",
  scenario:
    "Two waveguides on a chip run side by side with a coupling of 0.5 per millimetre. A length of 1.571 mm should split the light equally. " +
    "After production the guides differ slightly in width, a mismatch of 0.4 per millimetre. Is the splitter still usable?",
  inputs: { couplingLength: 1571, couplingCoeff: 0.5, propConstDiff: 0.4 },
  results: ["coupledFraction", "maxTransfer", "peakLength"],
  steps(c) {
    return [
      `${c.output("coupledFraction")} of the light crosses over instead of 50 %.`,
      `That is an imbalance of only ${c.value(10 * Math.log10(c.out("throughPower") / c.out("coupledPower")), "dB", 2)}. A splitter tolerates the mismatch well.`,
      `A full transfer does not. At the best length, ${c.output("peakLength")}, no more than ${c.output("maxTransfer")} cross over, and no other length does better.`,
      "A switch or a crossing coupler therefore needs well matched guides. The coupling itself changes with the gap between the guides, and that error is often the larger one.",
    ];
  },
  check(c) {
    // The coupled-mode equations, integrated step by step: a' = −jκ b e^(jΔz), b' = −jκ a e^(−jΔz).
    const N = 20000, h = 1.571 / N, k = 0.5, D = 0.4;
    let ar = 1, ai = 0, br = 0, bi = 0;
    for (let i = 0; i < N; i++) {
      const p = D * (i + 0.5) * h, cp = Math.cos(p), sp = Math.sin(p);
      const f = (xr: number, xi: number, yr: number, yi: number) => [k * (yr * sp + yi * cp), -k * (yr * cp - yi * sp), k * (-xr * sp + xi * cp), -k * (xr * cp + xi * sp)];
      const m = f(ar, ai, br, bi).map((v) => (v * h) / 2);
      const s = f(ar + m[0], ai + m[1], br + m[2], bi + m[3]);
      ar += h * s[0]; ai += h * s[1]; br += h * s[2]; bi += h * s[3];
    }
    const crossed = 100 * (br * br + bi * bi), stayed = 100 * (ar * ar + ai * ai);
    return {
      text:
        `Following both waves in 20 000 small steps through the coupled equations, without the closed formula, puts ${c.value(crossed, "%", 4)} into the second guide and leaves ${c.value(stayed, "%", 4)} in the first.`,
      pass: Math.abs(crossed / c.out("coupledFraction") - 1) < 1e-3 && Math.abs(crossed + stayed - 100) < 0.01,
    };
  },
});
