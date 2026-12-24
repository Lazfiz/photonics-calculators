import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/wide-bandpass",
  title: "Green filter from two edge filters",
  scenario:
    "A camera needs a filter that passes 510 to 590 nm. A long-pass stack goes on the front of a glass plate and a short-pass stack on the back, " +
    "each with twelve periods of 2.35 and 1.45. Where do the edges end up?",
  inputs: { cutOn: 510, cutOff: 590, pairs: 12 },
  results: [["passbandShort", 4], ["passbandLong", 4], "width", "meanTransmittance"],
  steps(c) {
    return [
      `The design wavelengths are ${c.output("frontLambda0")} for the front stack and ${c.output("backLambda0")} for the back one.`,
      `The filter is half open at ${c.output("passbandShort", 4)} and ${c.output("passbandLong", 4)}, so the band is ${c.output("width")} wide instead of 80 nm.`,
      "The 510 and 590 nm are the edges of an endless stack. Twelve periods have softer flanks that reach into the band by about 7 nm on each side. Moving both stacks outward by that much restores the width.",
      `Inside the band the mean transmittance is ${c.output("meanTransmittance")}, because ripples remain and the flanks count too. One ripple near the long edge even dips just below one half. Adapted outer layers smooth the ripples, and they are the usual next step.`,
    ];
  },
  check(c) {
    const half = (2 / Math.PI) * Math.asin(0.9 / 3.8);
    const front = 510 * (1 - half), back = 590 * (1 + half);
    return {
      text:
        `The half width of a stack is (2/π) asin(0.9/3.8) = ${c.value(half, "")}. The front stack is centred at 510 × (1 − ${c.value(half, "")}) = ${c.value(front, "nm")}, ` +
        `the back one at 590 × (1 + ${c.value(half, "")}) = ${c.value(back, "nm")}. Both half-power points must lie inside 510 to 590 nm, and they do.`,
      pass:
        Math.abs(front / c.out("frontLambda0") - 1) < 1e-6 && Math.abs(back / c.out("backLambda0") - 1) < 1e-6 &&
        c.out("passbandShort") > 510 && c.out("passbandLong") < 590 && Math.abs(c.out("passbandShort") - 510 - 7) < 1 && Math.abs(590 - c.out("passbandLong") - 7) < 1,
    };
  },
});
