import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/pmt",
  title: "A ten-stage photomultiplier on ten million photons per second",
  scenario:
    "A photomultiplier with ten dynodes, four secondary electrons per hit and 28 % quantum efficiency looks at 10⁷ photons/s. " +
    "Its anode dark current is 2 nA. The amplifier behind it has 1 MHz of bandwidth.",
  inputs: { numDynodes: 10, secondaryEmission: 4, qe: 0.28, darkCurrent: 2, photonRate: 1e7, bandwidth: 1 },
  results: ["gain", "signalCurrent", "excessNoise", "snr"],
  steps(c) {
    return [
      `Ten stages multiply each photoelectron by δⁿ = 4¹⁰ = ${c.output("gain")}.`,
      `The cathode releases ${c.value(c.out("photoelectronRate"), "electrons/s")}, which arrive at the anode as ` +
        `${c.value(c.out("signalCurrent") * 1e6, "µA")}.`,
      `The dark current corresponds to ${c.value(c.out("darkElectrons"), "electrons/s")} at the cathode, ` +
        `${c.value((c.out("darkElectrons") / c.out("photoelectronRate")) * 100, "%")} of the signal, so it can be ignored here.`,
      `In 1 MHz the SNR is only ${c.output("snr")}: there are ${c.value(c.out("photoelectronRate") / 2e6, "photoelectrons")} per ` +
        "resolvable time slot. A 1 kHz band would raise it by √1000.",
    ];
  },
  check(c) {
    const delta = c.inputs.secondaryEmission as number;
    const F = delta / (delta - 1);
    const limit = Math.sqrt(c.out("photoelectronRate") / (2 * (c.inputs.bandwidth as number) * 1e6 * F));
    return {
      text:
        `For a long dynode chain the excess noise factor tends to δ/(δ − 1) = ${c.value(F, "")}. Without dark current the SNR would be ` +
        `√(N/(2BF)) = ${c.value(limit, "", 4)}; the result, ${c.output("snr", 4)}, is just below it.`,
      pass: Math.abs(F / c.out("excessNoise") - 1) < 1e-4 && c.out("snr") < limit && c.out("snr") > 0.99 * limit,
    };
  },
});
