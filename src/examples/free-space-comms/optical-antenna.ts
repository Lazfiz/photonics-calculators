import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/optical-antenna",
  title: "Antenna gain of a 13.5 cm laser terminal",
  scenario:
    "Two satellites in geostationary orbit, 45 000 km apart, talk at 1064 nm through 13.5 cm telescopes without a central obscuration. Each telescope passes 80 % of the light. " +
    "How wide should the laser beam be inside the telescope, and what arrives from a 5 W transmitter?",
  inputs: { aperture: 13.5, wavelength: 1064, obscuration: 0, efficiency: 0.8, beamQuality: 1, fill: 1.12 },
  results: [["txGain", 4], ["rxGain", 4], "gCoherent", "halfAngle"],
  steps(c) {
    const path = 20 * Math.log10((4 * Math.PI * 45e6) / 1.064e-6);
    return [
      `A narrow beam wastes the aperture and a wide one is cut off at the rim. The best compromise is an aperture ${c.output("optimumFill")} times as wide as the 1/e² beam.`,
      `At that ratio ${c.value(100 * c.out("gCoherent"), "%")} of the ideal gain is left. With the optics the transmitter reaches ${c.output("txGain", 4)} and the receiver ${c.output("rxGain", 4)}.`,
      `Spreading over 45 000 km costs ${c.value(path, "dB", 4)}, so ${c.value(path - c.out("txGain") - c.out("rxGain"), "dB")} are left between the two terminals.`,
      `From 5 W, or 37 dBm, ${c.value(10 * Math.log10(5000) + c.out("txGain") + c.out("rxGain") - path, "dBm")} arrives. The beam has a half-angle of ${c.output("halfAngle")}, so the pointing must be good to about a microradian.`,
    ];
  },
  check(c) {
    const area = Math.PI * 0.0675 ** 2;
    const fraction = (area / (1.064e-6 * 45e6)) ** 2 * c.out("gCoherent") * 0.8 * 0.8;
    const path = 20 * Math.log10((4 * Math.PI * 45e6) / 1.064e-6);
    const loss = path - c.out("txGain") - c.out("rxGain");
    return {
      text:
        `Without gains in dB, the received share is (A/λL)² times the three efficiencies: ${c.value(fraction * 1e9, "parts in 10⁹")}, or ${c.value(-10 * Math.log10(fraction), "dB")} of loss. ` +
        `That turns 5 W into ${c.value(5e6 * fraction, "µW")}.`,
      pass: Math.abs(-10 * Math.log10(fraction) - loss) < 0.01 && Math.abs(c.out("optimumFill") - 1.12) < 0.01,
    };
  },
});
