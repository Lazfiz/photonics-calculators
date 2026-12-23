import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/edge-filter",
  title: "A long-pass filter behind a 488 nm laser",
  scenario:
    "A fluorescence set-up excites at 488 nm and detects above 515 nm. The long-pass filter is a stack of 15 periods of TiO₂ " +
    "(n = 2.35) and SiO₂ (n = 1.46) on glass, with its edge set to 510 nm.",
  inputs: { type: "long", nH: 2.35, nL: 1.46, nSub: 1.52, nInc: 1, edgeWl: 510, pairs: 15 },
  results: ["halfPoint", "designWavelength", "zoneShort", ["layerCount", 1]],
  steps(c) {
    return [
      `The stack reflects from ${c.output("zoneShort")} to ${c.output("zoneLong")} if it is thick enough. Its centre lies at ${c.output("designWavelength")}.`,
      `With ${c.output("layerCount", 2)} layers the transmission reaches 50 % at ${c.output("halfPoint")}, a little beyond the edge of an endless stack.`,
      "The laser line at 488 nm falls inside the blocked zone, though near its end, where the blocking is weaker.",
      `Below ${c.output("zoneShort")} the filter transmits again. Room light at those wavelengths needs an absorbing glass as well.`,
    ];
  },
  check(c) {
    const nH = c.inputs.nH as number, nL = c.inputs.nL as number;
    const layers = [[nH, 0.5] as const, ...Array.from({ length: 29 }, (_, i) => [i % 2 ? nH : nL, 1] as const), [nH, 0.5] as const];
    const T = (nm: number) => 1 - stackReflectance(layers, c.inputs.nSub as number, c.out("designWavelength") / nm);
    return {
      text:
        `Built up layer by layer, ${layers.length} layers transmit ${c.value(100 * T(c.out("halfPoint")), "%")} at ${c.output("halfPoint")}. At 488 nm they ` +
        `transmit ${c.value(T(488), "", 2)}, an optical density of ${c.value(-Math.log10(T(488)), "", 2)}.`,
      pass: layers.length === c.out("layerCount") && Math.abs(T(c.out("halfPoint")) - 0.5) < 1e-3 && T(488) < 0.01,
    };
  },
});
