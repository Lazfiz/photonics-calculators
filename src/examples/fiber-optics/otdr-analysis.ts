import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/otdr-analysis",
  title: "Testing an 80 km link from one end",
  scenario:
    "An 80 km link has a splice every 5 km, 16 in all, each losing 0.05 dB. A reflectometer at 1550 nm is set to 1 µs pulses and " +
    "16 384 averages. Does it see the far end, and how close can two faults be?",
  inputs: { fiberLength: 80, pulseWidth: 1000, numSplices: 16, spliceLoss: 0.05, averages: 16384 },
  results: ["dynamicRange", "spanLoss", "farEndMargin", "resolution"],
  steps(c) {
    return [
      `Fibre and splices together lose ${c.output("spanLoss")} one way.`,
      `The fibre scatters back ${c.output("backscatterPulse")} of the launched power during a 1 µs pulse. Against the averaged receiver noise that gives a ` +
        `dynamic range of ${c.output("dynamicRange")}.`,
      `So the trace is still ${c.output("farEndMargin")} above the noise at the far end.`,
      `Two faults closer than ${c.output("resolution")} merge into one. A shorter pulse separates them but costs range, so a close-up of a suspect ` +
        "section is a second measurement.",
    ];
  },
  check(c) {
    const back = 0.1 * 10 ** (c.out("backscatterPulse") / 10);
    const noise = (0.5e-12 * Math.sqrt(1 / 2e-6)) / Math.sqrt(16384);
    const range = 5 * Math.log10(back / noise);
    const wait = (16384 * 2 * 80e3 * 1.4682) / c0;
    return {
      text:
        `The 100 mW pulse returns ${c.value(back * 1e9, "nW")}; the receiver noise after averaging is ${c.value(noise * 1e12, "pW")}. Halved in dB for the round trip, ` +
        `the ratio is ${c.value(range, "dB")}. The averages take at least ${c.value(wait, "s")}, one round trip each.`,
      pass: Math.abs(range - c.out("dynamicRange")) < 1e-6 && Math.abs(wait / c.out("acquisition") - 1) < 1e-6 && c.out("farEndMargin") > 0,
    };
  },
});
