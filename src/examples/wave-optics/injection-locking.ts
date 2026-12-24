import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/injection-locking",
  title: "Locking a 100 mW diode to a stable laser",
  scenario:
    "A laser diode of 100 mW should take over the frequency of a stable master laser. 1 mW of master light is matched into its mode. The diode has a linewidth enhancement factor of 3 " +
    "and runs 2 GHz above the master. Does it lock?",
  inputs: { masterPower: 1, slavePower: 100, alpha: 3, detuning: -2 },
  results: ["lowerEdge", "upperEdge", "width", ["locked", 1]],
  steps(c) {
    return [
      `The injected light is ${c.output("injectionRatioDb")} relative to the output.`,
      `Locking holds for a master from ${c.value(-c.out("lowerEdge"), "GHz")} below to ${c.output("upperEdge")} above the free diode, a range of ${c.output("width")}.`,
      "A master 2 GHz below lies inside, so the diode locks. A master 3 GHz above would not work, although 3 GHz below does: the coupling of gain and index makes the range lopsided.",
      "Close to the upper edge the lock can be unstable for such diodes, and the static range does not show that. The range shrinks with the square root of the master power. A diode drifts by a few gigahertz when it warms by 0.1 °C, so its temperature must be held.",
    ];
  },
  check(c) {
    const roundTrip = (2 * 3.9 * 300e-6) / c0;
    const rate = (1 - 0.32) / (Math.sqrt(0.32) * roundTrip) / (2 * Math.PI) / 1e9;
    return {
      text:
        `The coupling rate follows from the diode itself: a chip of 300 µm with 32 % facets gives (1 − R)/(√R · 2nL/c)/2π = ${c.value(rate, "GHz")}. ` +
        `1 % of the power is 10 % of the field, so the upper edge is ${c.value(rate / 10, "GHz")}. The lower one is √(1 + 3²) = ${c.value(Math.sqrt(10), "")} times farther out, ${c.value((rate / 10) * Math.sqrt(10), "GHz")}.`,
      pass: Math.abs(rate / 10 / c.out("upperEdge") - 1) < 1e-3 && Math.abs((rate / 10) * Math.sqrt(10) + c.out("lowerEdge")) < 0.01 && c.out("locked") === 1,
    };
  },
});
