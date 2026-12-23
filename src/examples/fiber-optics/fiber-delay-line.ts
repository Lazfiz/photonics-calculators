import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/fiber-delay-line",
  title: "An 11 km fibre delay for measuring a laser linewidth",
  scenario:
    "A narrow laser is beaten against its own light, delayed by 11 km of single-mode fibre. In the version of Dawson et al. (IEEE " +
    "Photon. Technol. Lett. 4, 1063, 1992) the light goes round the fibre several times. How fine a linewidth does one pass resolve?",
  inputs: { fiberLength: 11000, refractiveIndex: 1.468, signalWavelength: 1550, inputBitRate: 0.001, spectralWidth: 0.001, temperature: 26 },
  results: ["delay", "fsr", "thermalDelay"],
  steps(c) {
    return [
      `One pass takes n_g·L/c = ${c.output("delay")}.`,
      `The linewidth one pass resolves is about the inverse of that delay, ${c.value(c.out("fsr") * 1e3, "kHz")}. For a narrower laser the two beams are ` +
        "still partly in step when they meet, and the beat note comes out too narrow.",
      `Each further pass adds the same delay: after eight passes it is ${c.value((8 * c.out("delay")) / 1e6, "ms")}, which resolves ` +
        `${c.value((c.out("fsr") * 1e3) / 8, "kHz")}.`,
      `A drift of 1 °C changes the delay by ${c.output("thermalDelay")}. That is ${c.value((c.out("thermalDelay") * 1e-12 * c0) / 1.55e-6, "", 2)} ` +
        "optical periods, so the spool should be shielded from air currents.",
    ];
  },
  check(c) {
    const kHz = c.out("fsr") * 1e3, ms = (8 * c.out("delay")) / 1e6;
    return {
      text:
        `The paper gives a resolution of 18.2 kHz for 11 km, and its time axis has eight passes in 0.44 ms. The page gives ${c.value(kHz, "kHz")} and ` +
        `${c.value(ms, "ms")}. The 2 % between them is the rounding of the paper's delay to 5 µs per kilometre.`,
      pass: Math.abs(kHz - 18.2) < 0.4 && Math.abs(ms - 0.44) < 0.01,
    };
  },
});
