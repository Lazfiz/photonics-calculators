import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/depolarization",
  title: "Quartz plate that depolarizes an LED",
  scenario:
    "A spectrometer reads differently for each polarization, which disturbs a measurement with a polarized 660 nm LED. The LED is 20 nm wide. " +
    "A quartz plate of 3 mm, with its axis at 45° to the polarization, is put in front. Does it remove the polarization?",
  inputs: { mode: "retarder", crystal: "quartz", shape: "gaussian", thickness: 3, wavelength: 660, bandwidth: 20 },
  results: ["dopOut", "groupRetardance", "halfThickness"],
  steps(c) {
    return [
      "Each wavelength leaves the plate with its own polarization. Summed over the whole line, they cancel.",
      `The two polarizations arrive ${c.output("groupRetardance")} apart, more than the coherence of the LED can bridge.`,
      `The degree of polarization falls to ${c.output("dopOut", 2)}. It would be one half at ${c.output("halfThickness")}.`,
      "This works only with the axis at 45°. Light polarized along the axis passes unchanged, so an unknown polarization takes two plates, one twice as thick as the other, at 45° to each other. " +
        "A laser line is far too narrow for this method.",
    ];
  },
  check(c) {
    const halves = (3 / c.out("halfThickness")) ** 2;
    const coherence = ((4 * Math.LN2) / Math.PI) * (0.66 ** 2 / 0.02);
    return {
      text:
        `A Gaussian line loses half of its fringe contrast after a delay of (2 ln 2/π) λ²/Δλ = ${c.value(coherence / 2, "µm")}. The plate gives ${c.value(c.out("groupRetardance") / (coherence / 2), "")} times that, ` +
        `and the loss goes with the square: ½ to the power ${c.value(halves, "")} is ${c.value(0.5 ** halves, "", 2)}.`,
      pass: Math.abs(c.out("groupRetardance") / (coherence / 2) / Math.sqrt(halves) - 1) < 0.02 && Math.abs(0.5 ** halves / c.out("dopOut") - 1) < 0.02,
    };
  },
});
