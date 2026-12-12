import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/sensor-cmos",
  title: "SNR of a cooled sCMOS camera at 100 photons per pixel",
  scenario:
    "A fluorescence image puts about 100 photons on each pixel of a 6.5 µm sCMOS camera with 70 % quantum " +
    "efficiency, 1.5 e⁻ read noise and a sensor cooled to 0 °C. The exposure is 100 ms. What limits the " +
    "signal-to-noise ratio?",
  inputs: {
    photons: 100, quantumEfficiency: 0.7, pixelPitch: 6.5, wellCapacity: 25000, readNoise: 1.5, darkCurrent: 2,
    sensorTemp: 0, doublingTemp: 6, exposureTime: 100, conversionGain: 0.5, bitDepth: 16,
  },
  results: ["signal", "noise", "snr", "darkCharge"],
  steps(c) {
    return [
      `Of the 100 photons, the 70 % quantum efficiency turns ${c.output("signal")} into charge. Their shot noise ` +
        "alone is √70 = 8.37 e⁻.",
      `Cooling to 0 °C cuts the dark current from 2 e⁻/s at 25 °C to ${c.output("darkRate")}, so 100 ms adds only ` +
        `${c.output("darkCharge")} per pixel.`,
      `Shot noise, read noise and dark charge add in quadrature, so the total noise is ${c.output("noise")} and the SNR is ` +
        `${c.output("snr")}. That is close to the shot-noise limit of 8.37: at 70 e⁻ the camera is photon-limited.`,
    ];
  },
  check(c) {
    const i = c.inputs as Record<string, number>;
    const S = i.photons * i.quantumEfficiency;
    const darkRate = i.darkCurrent * 2 ** ((i.sensorTemp - 25) / i.doublingTemp);
    const dark = darkRate * i.exposureTime * 1e-3;
    const quant = i.conversionGain / Math.sqrt(12);
    const noise = Math.sqrt(S + dark + i.readNoise ** 2 + quant ** 2);
    return {
      text:
        `2 e⁻/s × 2^(−25/6) = ${c.value(darkRate, "e⁻/s", 4)}; √(70 + ${c.value(dark, "", 3)} + 1.5² + (0.5/√12)²) = ` +
        `${c.value(noise, "e⁻", 5)}, so SNR = 70/${c.value(noise, "", 5)} = ${c.value(S / noise, "", 4)}.`,
      pass: Math.abs(darkRate / c.out("darkRate") - 1) < 1e-9 && Math.abs(noise / c.out("noise") - 1) < 1e-9,
    };
  },
});
