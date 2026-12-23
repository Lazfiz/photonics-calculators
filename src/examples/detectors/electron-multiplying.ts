import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/electron-multiplying",
  title: "EMCCD or sCMOS for one electron per pixel?",
  scenario:
    "Single molecules leave one photoelectron per pixel and frame. An EMCCD with 50 e⁻ read noise and a gain of 500 competes with an sCMOS camera of 1.6 e⁻ read noise. " +
    "Which one gives the better image, assuming the same quantum efficiency?",
  inputs: { signalElectrons: 1, emccdReadNoise: 50, scmosReadNoise: 1.6, emGain: 500 },
  results: ["emccdSnr", "scmosSnr", "enf2"],
  steps(c) {
    return [
      "The EMCCD multiplies the charge before it is read out. Its read noise shrinks to 50/500 = 0.1 e⁻ and no longer matters.",
      `The multiplication is random, though. It raises the noise power by F² = ${c.output("enf2")}, as if half of the photons were lost.`,
      `At one electron per pixel the EMCCD reaches ${c.output("emccdSnr")} and the sCMOS camera ${c.output("scmosSnr")}. The EMCCD wins.`,
      `That turns around at ${c.value((1.6 ** 2 - 0.01) / (c.out("enf2") - 1), "electrons", 2)} per pixel. Above it the sCMOS camera is better, and it has smaller pixels and a higher frame rate.`,
    ];
  },
  check(c) {
    const em = 1 / Math.sqrt(c.out("enf2") * 1.001 + 0.01);
    const cmos = 1 / Math.sqrt(1.001 + 1.6 ** 2);
    const ideal = 1;
    return {
      text:
        `By hand, 1/√(${c.value(c.out("enf2"), "")} + 0.01) = ${c.value(em, "")} and 1/√(1 + 2.56) = ${c.value(cmos, "")}. A camera without any noise would reach ${c.value(ideal, "", 1)}, ` +
        "the limit set by the light itself.",
      pass: Math.abs(em / c.out("emccdSnr") - 1) < 1e-3 && Math.abs(cmos / c.out("scmosSnr") - 1) < 1e-3 && c.out("emccdSnr") < ideal,
    };
  },
});
