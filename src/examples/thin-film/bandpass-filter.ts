import { stackReflectance } from "../quarter-waves";
import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/bandpass-filter",
  title: "A 1 nm filter that picks one telecom channel at 1550 nm",
  scenario:
    "A receiver should pass one channel at 1550 nm and block the neighbours, which are 1.6 nm away. The filter has three cavities of silica between " +
    "tantala and silica mirrors (n = 2.1 and 1.45) on fused silica. Is it narrow enough?",
  inputs: { nH: 2.1, nL: 1.45, nSub: 1.45, spacerN: 1.45, centerWl: 1550, cavityPairs: 8, cavities: 3 },
  results: ["fwhm", "peakTransmittance", "resolvingPower", ["layerCount", 3]],
  steps(c) {
    const next = 100 * (1 - stackReflectance(layers(), 1.45, 1550 / 1551.6));
    return [
      `Eight layer pairs per mirror and three cavities make ${c.output("layerCount", 3)} layers. The pass band is ${c.output("fwhm")} wide, 1/${c.value(c.out("resolvingPower"), "", 2)} of the wavelength.`,
      `At its best it transmits ${c.output("peakTransmittance")}, and ${c.output("centerTransmittance")} at 1550 nm. The dip in the middle is typical of several coupled cavities.`,
      `The neighbour at 1551.6 nm still gets ${c.value(next, "%", 2)} through. A single cavity of the same width would let ${c.value(100 / (1 + (3.2 / c.out("fwhm")) ** 2), "%", 2)} pass; the extra cavities steepen the sides.`,
      "Real filters lose a little more to absorption. A tilt or a change in temperature shifts the narrow band, so both need control.",
    ];
  },
  check(c) {
    const s = layers();
    const T = (nm: number) => 100 * (1 - stackReflectance(s, 1.45, 1550 / nm));
    const half = c.out("peakTransmittance") / 2;
    return {
      text:
        `Carrying the admittance through all ${c.value(s.length, "")} layers gives ${c.value(T(1550), "%")} at 1550 nm. At the two edges it gives ${c.value(T(c.out("passbandShort")), "%")} and ` +
        `${c.value(T(c.out("passbandLong")), "%")}, half the peak.`,
      pass: s.length === c.out("layerCount") && Math.abs(T(1550) - c.out("centerTransmittance")) < 0.01 &&
        Math.abs(T(c.out("passbandShort")) - half) < 0.1 && Math.abs(T(c.out("passbandLong")) - half) < 0.1,
    };
  },
});

/** Three cavities (HL)⁸ 2L (LH)⁸, coupled by one L layer. */
function layers(): [number, number][] {
  const mirror = Array.from({ length: 8 }, (): [number, number][] => [[2.1, 1], [1.45, 1]]).flat();
  const cavity: [number, number][] = [...mirror, [1.45, 2], ...[...mirror].reverse()];
  return [...cavity, [1.45, 1], ...cavity, [1.45, 1], ...cavity];
}
