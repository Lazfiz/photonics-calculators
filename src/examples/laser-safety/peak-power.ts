import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/peak-power",
  title: "Peak power of a 0.33 ps pulse",
  scenario:
    "A mode-locked laser emits 0.6 pJ in 0.33 ps; the paper (Electron. Lett. 28, 1480, 1992) prints a peak power of 1.9 W. The page starts from average " +
    "power, so a train of 10⁹ pulses per second is assumed here: 0.6 mW on average, with the light on for 0.033 % of the time.",
  inputs: { avgPower: 0.0006, repRate: 1e9, dutyCycle: 0.033 },
  results: ["peakRectangular", "peakSech2", "duration"],
  steps(c) {
    return [
      `Average power over repetition rate is the pulse energy, ${c.value(c.out("energy") * 1e6, "pJ")}. The duty cycle over the rate is the duration, ` +
        `${c.value(c.out("duration") * 1e3, "ps")}.`,
      `Energy over duration gives ${c.output("peakRectangular")}, ${c.value(c.out("peakRectangular") / 0.0006, "", 2)} times the average power.`,
      `A real pulse has rounded flanks. A sech² pulse of this width peaks at ${c.output("peakSech2")}, a Gaussian one at ${c.output("peakGaussian")}.`,
      "The peak power alone does not say whether a beam can injure an eye. The exposure limits for pulses go by energy per pulse, by average power and by wavelength; " +
        "the pulsed-MPE page covers them.",
    ];
  },
  check(c) {
    const low = 0.55 / 0.33, high = 0.65 / 0.33;
    return {
      text:
        `The printed 0.6 pJ is rounded, so the pulse holds 0.55 to 0.65 pJ, and energy over duration lies between ${c.value(low, "W")} and ${c.value(high, "W")}. ` +
        `Both the printed 1.9 W and the page's ${c.output("peakRectangular")} are inside.`,
      pass: low < 1.9 && high > 1.9 && c.out("peakRectangular") > low && c.out("peakRectangular") < high && c.out("peakSech2") < c.out("peakRectangular"),
    };
  },
});
