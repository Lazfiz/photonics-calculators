import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/retarder-types",
  title: "Half-wave plate for 1064 nm: multi-order or zero-order?",
  scenario:
    "A quartz half-wave plate turns the polarization of a 1064 nm laser. A multi-order plate of ten extra waves is thick and sturdy; a true zero-order plate is thin and fragile. " +
    "The laser can be off by 1 nm. Which plates keep the retardance within 1 %?",
  inputs: { wavelength: 1064, retardance: 0.5, lambda1: 900, lambda2: 1200 },
  results: ["zeroThickness", ["multiThickness", 4], ["multiBandLow", 5], ["multiBandHigh", 5]],
  steps(c) {
    const multi = c.out("multiBandHigh") - c.out("multiBandLow");
    const zero = c.out("zeroBandHigh") - c.out("zeroBandLow");
    return [
      `A single half wave needs only ${c.output("zeroThickness")} of quartz. With ten extra waves the plate is ${c.value(c.out("multiThickness") / 1000, "mm")} thick.`,
      `The thick plate stays within 1 % from ${c.output("multiBandLow", 5)} to ${c.output("multiBandHigh", 5)}, a band of ${c.value(multi, "nm", 2)}. A laser 1 nm off is outside it.`,
      `The zero-order plate allows ${c.value(zero, "nm", 2)}. So does a pair of thick plates with crossed axes, whose extra waves cancel.`,
      `Tilt is the other trap: 5° changes the thick plate by ${c.value(Math.abs(c.out("multiTilt")), "waves", 2)} and the crossed pair by ${c.value(Math.abs(c.out("compoundTilt")), "waves", 2)}. ` +
        `The thin plate moves by ${c.value(Math.abs(c.out("zeroTilt")), "waves", 1)}.`,
    ];
  },
  check(c) {
    const half = (0.01 * 0.5 * 1064) / 10.5;
    const actual = (c.out("multiBandHigh") - c.out("multiBandLow")) / 2;
    return {
      text:
        `The thickness goes with the number of waves, 10.5 against 0.5: ${c.value(c.out("multiThickness") / c.out("zeroThickness"), "")} times. A retardance of 10.5 waves goes roughly as 1/λ, so ` +
        `0.005 wave is reached after ${c.value(half, "nm", 2)}; the page finds ${c.value(actual, "nm", 2)} to each side.`,
      pass: Math.abs(c.out("multiThickness") / c.out("zeroThickness") - 21) < 1e-6 && Math.abs(actual / half - 1) < 0.1,
    };
  },
});
