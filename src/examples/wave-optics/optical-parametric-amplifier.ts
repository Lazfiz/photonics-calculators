import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/optical-parametric-amplifier",
  title: "Mid-infrared light from a 1064 nm laser",
  scenario:
    "Pulses with 30 kW of peak power at 1064 nm pump a 20 mm crystal of periodically poled lithium niobate. A seed laser adds 1 W at 1550 nm. " +
    "How much is the seed amplified, and what comes out in the mid-infrared?",
  inputs: { peakPower: 30 },
  results: ["idlerWavelength", "gain", "signalOut", "idlerOut", "qpmPeriod"],
  steps(c) {
    return [
      `Each pump photon splits into one at 1550 nm and one with the energy left over, at ${c.output("idlerWavelength")}.`,
      `The crystal keeps the three waves in step with domains that flip every ${c.output("qpmPeriod")}.`,
      `The seed grows ${c.output("gain")} times to ${c.output("signalOut")}, and ${c.output("idlerOut")} appears in the mid-infrared.`,
      `That uses ${c.value(100 * c.out("pumpFractionDrawn"), "%", 2)} of the pump. A stronger seed or a tighter focus takes out more, until the pump runs low and the gain drops.`,
    ];
  },
  check(c) {
    const idler = 1 / (1 / 1064 - 1 / 1550);
    const gain = Math.cosh(c.out("gainLength")) ** 2;
    const idlerOut = (1550 / idler) * (gain - 1);
    return {
      text:
        `1/1064 − 1/1550 is 1/${c.value(idler, "nm", 4)}. With the waves in step the gain is cosh²(ΓL) = cosh² ${c.value(c.out("gainLength"), "")} = ${c.value(gain, "")}. ` +
        `Signal and idler gain the same number of photons, which makes ${c.value(idlerOut, "W")} at the longer wavelength.`,
      pass: Math.abs(idler / c.out("idlerWavelength") - 1) < 1e-4 && Math.abs(gain / c.out("gain") - 1) < 1e-4 && Math.abs(idlerOut / c.out("idlerOut") - 1) < 1e-4,
    };
  },
});
