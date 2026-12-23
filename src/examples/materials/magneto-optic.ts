import { defineExample } from "../types";

export default defineExample({
  href: "/materials/magneto-optic",
  title: "TGG rod for a 1064 nm Faraday isolator",
  scenario:
    "A Faraday isolator for 1064 nm turns the polarization by 45° in a TGG rod inside a ring magnet with an average field of 1 T. " +
    "The rod is 21 mm long. Is the rotation right, and how much does the temperature matter?",
  inputs: { material: "tgg", wavelength: 1064, fieldStrength: 1, length: 21 },
  results: ["verdet", "rotation", "length45"],
  steps(c) {
    const drift = Math.abs(c.out("rotation")) * (10 / 295);
    return [
      `TGG turns the polarization by V = ${c.output("verdet")} at 1064 nm. The sign only tells the direction.`,
      `Over 21 mm at 1 T that is VBL = ${c.output("rotation")}. The exact length for 45° is ${c.output("length45")}.`,
      "The rotation has the same sense for light in both directions. On the way back it adds up to 90°, and the input polarizer stops the light.",
      `V falls roughly as 1/T. Ten degrees warmer near room temperature, the rotation is off by ${c.value(drift, "°", 2)}, which limits the isolation to ` +
        `${c.value(-20 * Math.log10(Math.sin((drift * Math.PI) / 180)), "dB", 2)}.`,
    ];
  },
  check(c) {
    const degrees = (c.out("verdet") * 0.021 * 180) / Math.PI;
    const error = Math.abs(Math.abs(degrees) - 45);
    return {
      text:
        `${c.value(Math.abs(c.out("verdet")), "rad/m")} at 1 T over 0.021 m is ${c.value(Math.abs(degrees), "°")}, ${c.value(error, "°", 2)} from the target. ` +
        `An error that small leaks sin² of itself, ${c.value(-20 * Math.log10(Math.sin((error * Math.PI) / 180)), "dB", 2)} down, so the crystal quality sets the limit instead.`,
      pass: Math.abs(degrees / c.out("rotation") - 1) < 1e-6 && error < 0.2,
    };
  },
});
