import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/narrow-bandpass",
  title: "A sunlight filter for a 905 nm rangefinder",
  scenario:
    "A rangefinder detects pulses from a 905 nm diode in daylight. The narrower its filter, the less sunlight gets in, but the " +
    "diode drifts by about 0.3 nm per kelvin. The design has two cavities with five-pair mirrors.",
  inputs: { nH: 2.1, nL: 1.46, nSub: 1.52, spacerN: 1.46, centerWl: 905, mirrorPairs: 5, cavities: 2 },
  results: ["fwhm", "peakTransmittance", ["passbandShort", 4], ["passbandLong", 4], ["layerCount", 1]],
  steps(c) {
    const half = c.out("fwhm") / 2;
    return [
      `The ${c.output("layerCount", 1)} layers pass ${c.output("peakTransmittance")} at best, over a band ${c.output("fwhm")} wide.`,
      `The band runs from ${c.output("passbandShort", 4)} to ${c.output("passbandLong", 4)}.`,
      `Half the width is ${c.value(half, "nm")}. At 0.3 nm/K the diode leaves the band after ±${c.value(half / 0.3, "K", 2)}, so ` +
        "it needs temperature control, or the filter has to be several times wider.",
      `The mirrors only work from ${c.output("zoneShort")} to ${c.output("zoneLong", 4)}. Sunlight outside that range needs a ` +
        "separate blocking filter.",
    ];
  },
  check(c) {
    const nH = c.inputs.nH as number, nL = c.inputs.nL as number;
    const p = c.inputs.mirrorPairs as number;
    const mirror = Array.from({ length: p }, () => [[nH, 1], [nL, 1]] as const).flat();
    const cavity = [...mirror, [c.inputs.spacerN as number, 2] as const, ...[...mirror].reverse()];
    const stack = [...cavity, [nL, 1] as const, ...cavity];
    const T = (nm: number) => 100 * (1 - stackReflectance(stack, c.inputs.nSub as number, 905 / nm));
    const edges = [T(c.out("passbandShort")), T(c.out("passbandLong"))];
    return {
      text:
        `Built up layer by layer from the substrate, ${stack.length} layers transmit ${c.value(edges[0], "%")} and ${c.value(edges[1], "%")} at the ` +
        `two edges, half of the ${c.output("peakTransmittance")} peak.`,
      pass: stack.length === c.out("layerCount") && edges.every((t) => Math.abs(t / (c.out("peakTransmittance") / 2) - 1) < 1e-3),
    };
  },
});
