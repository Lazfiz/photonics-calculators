import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/stimulated-raman-microscopy",
  title: "Is one microsecond per pixel enough?",
  scenario:
    "A stimulated Raman microscope looks at a weak CH₂ band at 2850 cm⁻¹ with a gain coefficient of 0.02 cm/GW. Pump (800 nm) and Stokes beam bring 20 mW each to the sample, at NA 1.2. " +
    "Does a pixel time of 1 µs give a usable image?",
  inputs: { ramanShift: 2850, na: 1.2, pumpPower: 20, stokesPower: 20, deltaSource: "gain", ramanGain: 0.02, pixelDwell: 1 },
  results: ["stokesWavelength", "estimatedDelta", "minDelta", "snr", "frameTime"],
  steps(c) {
    return [
      `The Stokes beam has to be tuned to ${c.output("stokesWavelength")}. Then it gains ${c.output("estimatedDelta")} from the pump.`,
      `That is a tiny change on a bright beam. In 1 µs the detector counts ${c.output("photoelectrons")}, and their shot noise hides everything below ${c.output("minDelta")}.`,
      `The signal-to-noise ratio is ${c.output("snr")}. A frame of 512 × 512 pixels takes ${c.output("frameTime")}. That is a usable, slightly grainy image, and ${c.value(1 / c.out("frameTime"), "", 1)} of them fit into a second.`,
      `A ratio of 20 would need ${c.value((20 / c.out("snr")) ** 2, "µs", 2)} per pixel. The laser must be quiet at the modulation frequency, because its own noise is not included.`,
    ];
  },
  check(c) {
    const peak = (2 * Math.sqrt(Math.LN2 / Math.PI) * 20e-3) / (80e6 * 6e-12);
    const delta = (0.02e-11 * c.out("focusFactor") * 1e6 * peak) / Math.SQRT2;
    const N = (20e-3 * 1e-6 * 0.8 * c.out("stokesWavelength") * 1e-9) / (h * c0);
    return {
      text:
        `In its 6 ps pulses the pump reaches ${c.value(peak, "W")}. Gain coefficient × focus factor × power, averaged over the overlapping pulses (1/√2), gives ${c.value(delta * 1e6, "ppm")}. ` +
        `20 mW for 1 µs are ${c.value(N, "electrons")}, and δ√N = ${c.value(delta * Math.sqrt(N), "")}.`,
      pass: Math.abs((delta * 1e6) / c.out("estimatedDelta") - 1) < 0.01 && Math.abs((delta * Math.sqrt(N)) / c.out("snr") - 1) < 0.01,
    };
  },
});
