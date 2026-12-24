import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/micro-bend",
  title: "Fibre pressed onto a wire mesh",
  scenario:
    "Ten metres of standard single-mode fibre lie on a mesh under a cable cover. The mesh has a period of 0.5 mm and pushes the fibre sideways by only 5 nm. " +
    "Does that matter at 1550 nm?",
  inputs: { period: 0.5, amplitudeNm: 5, length: 10 },
  results: ["total", "dBPerMetre", "Lc", "minBendRadius"],
  steps(c) {
    return [
      `The tightest bend has a radius of ${c.value(c.out("minBendRadius") / 1000, "m")}. A single bend like that would be harmless.`,
      `The regular period is the problem. Below ${c.output("Lc")} it couples light from the core into the cladding.`,
      `The loss is ${c.output("dBPerMetre")}, or ${c.output("total")} over ten metres. That is as much as several kilometres of the same fibre.`,
      `Petermann's older formula, a Gaussian mode and a fibre without a core, gives only ${c.output("gaussian")}. A real mesh is less regular than a sine wave, so expect the true loss to differ.`,
      "The loss grows with the square of the push: 10 nm would cost four times as much. A soft layer under the fibre, or a mesh with a period above the critical one, avoids it.",
    ];
  },
  check(c) {
    const n1 = 1.4494, na = 0.1246;
    const n2 = Math.sqrt(n1 ** 2 - na ** 2);
    const b = (1.1428 - 0.996 / c.out("V")) ** 2;
    const beat = 1.55e-3 / (b * (n1 - n2));
    return {
      text:
        `The critical period is λ/(n_eff − n₂). At V = ${c.output("V")} the usual fit (1.1428 − 0.996/V)² puts the mode ${c.value(100 * b, "%")} of the way from cladding to core index. ` +
        `The difference is ${c.value(b * (n1 - n2), "")}, and 1.55 µm divided by it is ${c.value(beat, "mm")}.`,
      pass: Math.abs(beat / c.out("Lc") - 1) < 0.01 && c.out("Lc") > 0.5,
    };
  },
});
