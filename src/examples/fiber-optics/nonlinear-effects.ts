import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/nonlinear-effects",
  title: "40 channels at 1 mW: does the fibre distort them?",
  scenario:
    "An 80 km span of standard fibre carries 40 wavelength channels, 50 GHz apart, with 0 dBm each. " +
    "Do the channels disturb themselves or each other through the glass?",
  inputs: { power: 0, length: 80, polarization: "standard", numChannels: 40, channelSpacing: 50 },
  results: ["effectiveLength", "phiSPM", "phiXPM", "fwmRatioDb", "sbsThreshold"],
  steps(c) {
    return [
      `Loss weakens the light along the way, so the nonlinearity acts over ${c.output("effectiveLength")} instead of 80 km.`,
      `A channel shifts its own phase by ${c.output("phiSPM")}, which does no harm. The other 39 channels together could add up to ${c.output("phiXPM")}.`,
      `That is an upper bound. The channels travel at different speeds, so most of it averages out. Four-wave mixing products stay ${c.value(-c.out("fwmRatioDb"), "dB")} below a channel.`,
      `Backscattering by sound waves starts at ${c.output("sbsThreshold")} for a very narrow line, so 0 dBm stays below it. One such span is nearly linear, but the phases of several spans in a row add up.`,
    ];
  },
  check(c) {
    const a = (0.2 * Math.LN10) / 10;
    const L = (1 - Math.exp(-a * 80)) / a;
    const phi = c.out("gamma") * 1e-3 * L;
    return {
      text:
        `(1 − e^(−αL))/α gives ${c.value(L, "km")}. With γ = ${c.output("gamma")} and 1 mW the own phase is ${c.value(phi, "rad")}. ` +
        `Each of the 39 others counts twice, 2 × 39 × ${c.value(phi, "")} = ${c.value(78 * phi, "rad")}.`,
      pass: Math.abs(L / c.out("effectiveLength") - 1) < 1e-6 && Math.abs(phi / c.out("phiSPM") - 1) < 1e-6 && Math.abs((78 * phi) / c.out("phiXPM") - 1) < 1e-6,
    };
  },
});
