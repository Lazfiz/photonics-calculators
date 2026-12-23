import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/sbs-threshold",
  title: "Launching 10 mW from a narrow laser into 50 km",
  scenario:
    "A 1550 nm laser with a 100 kHz linewidth is to launch 10 mW into 50 km of standard fibre. Above the Brillouin threshold " +
    "the fibre sends the extra power back to the transmitter.",
  inputs: {
    wavelength: 1550, fiberLength: 50, effectiveArea: 80, loss: 0.2, brillouinGain: 5e-11, brillouinBandwidth: 35,
    laserLinewidth: 0.1,
  },
  results: ["thresholdStandard", "effectiveLength", "brillouinShift"],
  steps(c) {
    const factor = 10 / (c.out("thresholdStandard") / c.out("linewidthFactor"));
    return [
      `Loss weakens the pump along the way, so only ${c.output("effectiveLength")} of the 50 km counts for the gain.`,
      `The threshold is 21 K A_eff/(g_B L_eff) = ${c.output("thresholdStandard")} for standard fibre, K = 1.5. ` +
        `10 mW is ${c.value(10 / c.out("thresholdStandard"), "times", 2)} too much.`,
      `A broader source raises the threshold by 1 + Δν_s/Δν_B. Reaching 10 mW takes a factor of ${c.value(factor, "")}, a ` +
        `linewidth of about ${c.value((factor - 1) * (c.inputs.brillouinBandwidth as number), "MHz", 2)}, for instance by modulating the phase.`,
      `The returned light is shifted down by ${c.output("brillouinShift")}, which is how a spectrum analyser identifies it.`,
    ];
  },
  check(c) {
    const alpha = ((c.inputs.loss as number) * Math.LN10) / 10;
    const longest = 1 / alpha;
    const floor = (c.out("thresholdStandard") * c.out("effectiveLength")) / longest;
    return {
      text:
        `However long the fibre, L_eff cannot exceed 1/α = ${c.value(longest, "km")}. The threshold therefore never drops below ` +
        `${c.value(floor, "mW")}, and 50 km is already within ${c.value((c.out("thresholdStandard") / floor - 1) * 100, "%", 2)} of that.`,
      pass: c.out("effectiveLength") < longest && c.out("effectiveLength") < 50 && c.out("thresholdStandard") > floor,
    };
  },
});
