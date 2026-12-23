import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/ring-cavity",
  title: "A 42 cm ring that cleans up a laser beam",
  scenario:
    "A 1064 nm beam passes through a triangular ring cavity, 42 cm around, before an interferometer. The length is that of the " +
    "mode cleaner of Willke et al. (Opt. Lett. 23, 1704, 1998). Here the mirrors have a 1 m radius, and two of them couple 5 % " +
    "each; the second coupler is entered as the other loss.",
  inputs: { wavelength: 1064, roundTripLength: 420, mirrorR: 1000, numMirrors: 3, outputCouplerR: 0.95, intracavityLoss: 0.05 },
  results: ["fsr", "finesse", "linewidth", "waistTangential", "waistSagittal"],
  steps(c) {
    return [
      `Light goes around c/L times per second, so the resonances are ${c.output("fsr")} apart.`,
      `Each round trip keeps ${c.value(100 * c.out("roundTripFactor"), "%")} of the power, which gives a finesse of ` +
        `${c.output("finesse")} and a linewidth of ${c.output("linewidth")}.`,
      `Power noise faster than half the linewidth, ${c.value(c.out("linewidth") / 2, "MHz")}, is averaged out inside the ring. ` +
        "Slower noise passes.",
      `The mirrors are hit at ${c.output("incidenceAngle")}, so the mode is slightly elliptical: ${c.output("waistTangential")} in the ` +
        `plane of the ring and ${c.output("waistSagittal")} across it.`,
    ];
  },
  check(c) {
    const lifetime = 1e3 / (2 * Math.PI * c.out("photonLifetime"));
    return {
      text:
        `The paper prints a mode spacing of 713 MHz for 42 cm; the page gives ${c.output("fsr", 4)}. The stored light decays in ` +
        `${c.output("photonLifetime")}, and 1/(2πτ) = ${c.value(lifetime, "MHz")} is the linewidth again.`,
      pass: Math.abs(c.out("fsr") - 713) < 1 && Math.abs(lifetime / c.out("linewidth") - 1) < 0.005,
    };
  },
});
