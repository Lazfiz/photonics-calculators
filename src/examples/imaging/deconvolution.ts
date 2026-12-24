import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/deconvolution",
  title: "What deconvolution can bring back at 20 dB",
  scenario:
    "A widefield image is taken with a 1.4 NA oil lens at 520 nm. The signal power is 100 times the noise power (20 dB). " +
    "Up to which detail does a Wiener filter restore the contrast?",
  inputs: { na: 1.4, wavelengthNm: 520, snrInput: 20 },
  results: ["restoredPeriod", "passbandPeriod", "rayleighDistance", "peakGain"],
  steps(c) {
    return [
      `The lens passes periods down to ${c.output("passbandPeriod")}. Finer detail never reaches the camera, and no linear filter can return it.`,
      `Fine detail inside this range arrives with weak contrast. The filter lifts it, by at most ${c.value(c.out("peakGain"), "times")}, and lifts the noise as well.`,
      `At 20 dB the contrast comes back to at least half down to a period of ${c.output("restoredPeriod")}. Below that the noise wins.`,
      "More photons help more than a better algorithm: with ten times the light the limit moves closer to the cutoff. The noise is taken as equal at all frequencies, which is only roughly true in a real image.",
    ];
  },
  check(c) {
    const v = c.out("nuHalf");
    const H = (2 / Math.PI) * (Math.acos(v) - v * Math.sqrt(1 - v * v));
    return {
      text:
        `The Wiener filter returns half the contrast where the transfer function equals the noise amplitude, 1/√100 = 0.1. At ${c.value(100 * v, "%")} of the cutoff the transfer function of a perfect lens is ${c.value(H, "")}. ` +
        `The period there is ${c.value(520 / 2.8, "nm")} / ${c.value(v, "")} = ${c.value(520 / 2.8 / v, "nm")}.`,
      pass: Math.abs(H - 0.1) < 1e-4 && Math.abs(520 / 2.8 / v / c.out("restoredPeriod") - 1) < 1e-6,
    };
  },
});
