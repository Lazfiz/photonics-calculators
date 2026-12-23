import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/jones-chain",
  title: "Why a quarter-wave plate blocks a mirror reflection",
  scenario:
    "A mirror behind a polarizer at 45° sends light straight back to the laser. A quarter-wave plate is placed between them, with its fast axis horizontal. " +
    "Unfolded at the mirror, the light passes the same plate twice. What reaches the polarizer on the way back?",
  inputs: { input: "linear-45", element1: "qwp-fast-h", element2: "qwp-fast-h" },
  results: ["transmission", "psi"],
  steps(c) {
    return [
      "The first pass turns the 45° light into circular light. The mirror sends it back through the same plate.",
      `Two quarter waves make a half wave. The light leaves linear again, at ${c.output("psi")} instead of +45°.`,
      `The plate itself absorbs nothing in this model: the transmission is ${c.output("transmission")}.`,
      "The returning light is crossed with the polarizer, which therefore stops it. The same trick keeps reflections off displays.",
    ];
  },
  check(c) {
    const crossed = Math.cos(((c.out("psi") - 45) * Math.PI) / 180) ** 2;
    const leak = Math.sin(2 * Math.PI * 0.01) ** 2;
    return {
      text:
        `The angle to the polarizer is ${c.value(45 - c.out("psi"), "°")}, and Malus's law passes cos² 90° = 0. A real plate is off by a little: an error of 0.01 wave per pass lets ` +
        `sin²(2π · 0.01) = ${c.value(100 * leak, "%")} back through, an isolation of ${c.value(-10 * Math.log10(leak), "dB")}.`,
      pass: crossed < 1e-12 && Math.abs(c.out("transmission") - 1) < 1e-9 && leak < 0.005,
    };
  },
});
