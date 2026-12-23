import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/modulation-transfer",
  title: "Contrast of 3.45 µm pixels at their limit",
  scenario:
    "A machine vision camera has 3.45 µm pixels with a fill factor of 90 %. Charge spreads by 1 µm between the pixels, and the lens blurs each point with σ = 1 µm. " +
    "How much contrast is left in the finest pattern the sensor can sample?",
  inputs: { pixelPitch: 3.45, diffusionLength: 1, fillFactor: 0.9, opticalBlur: 1 },
  results: ["nyquist", "mtfNyquist", "pixelAperture", "chargeSpread", "opticalBlurTerm"],
  steps(c) {
    return [
      `The finest pattern has one line pair on two pixels, ${c.output("nyquist")}.`,
      `Each pixel averages over its own width of ${c.output("activeWidth")}. That alone leaves ${c.output("pixelAperture")} of the contrast.`,
      `Charge that wanders into the neighbouring pixel keeps ${c.output("chargeSpread")}, and the lens ${c.output("opticalBlurTerm")}.`,
      `The three multiply to ${c.output("mtfNyquist")}. The pattern is still visible, but edges look soft, and a sharper lens can only improve one of the three factors.`,
    ];
  },
  check(c) {
    const f = 1 / 6.9;
    const x = Math.PI * f * 3.45 * Math.sqrt(0.9);
    const pixel = Math.sin(x) / x;
    const lens = Math.exp(-2 * (Math.PI * f) ** 2);
    const rest = c.out("mtfNyquist") / 100 / pixel / lens;
    return {
      text:
        `One line pair on 6.9 µm is ${c.value(1000 * f, "lp/mm")}. A square aperture passes sin(x)/x = ${c.value(100 * pixel, "%")} and a Gaussian blur e^(−2π²σ²f²) = ${c.value(100 * lens, "%")}. ` +
        `Dividing both out of the total leaves ${c.value(100 * rest, "%")} for the charge.`,
      pass: Math.abs((100 * pixel) / c.out("pixelAperture") - 1) < 1e-3 && Math.abs((100 * rest) / c.out("chargeSpread") - 1) < 1e-3,
    };
  },
});
