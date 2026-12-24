import { hc_eV_nm } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/diode-laser-resonator",
  title: "Coated facets on a 980 nm pump diode",
  scenario:
    "A 980 nm pump diode has a 1 mm long cavity. Its rear facet is coated to reflect 95 % and its front facet 5 %. The internal loss is 3 cm⁻¹. " +
    "Where does it start to lase, and how much power leaves the front at 300 mA?",
  inputs: { cavityLength: 1000, mirrorR1: 0.95, mirrorR2: 0.05, alpha_i: 3 },
  results: ["mirrorLoss", "thresholdCurrent", "slopeEfficiency", "frontShare"],
  steps(c) {
    const front = c.out("slopeEfficiency") * (c.out("frontShare") / 100) * (0.3 - c.out("thresholdCurrent") / 1000);
    return [
      `The light that leaves through the mirrors counts as a loss of ${c.output("mirrorLoss")}. Together with the internal loss, the gain has to reach ${c.output("thresholdModalGain")}.`,
      `That happens at ${c.output("thresholdCurrent")}. Every further ampere adds ${c.value(c.out("slopeEfficiency"), "W")} of light.`,
      `The coatings send ${c.output("frontShare")} of it out of the front. At 300 mA that makes ${c.value(front * 1000, "mW")}.`,
      `The beam is far from round: ${c.output("fastFwhm")} across the layers and ${c.output("slowFwhm")} along them. The formula is for small angles and reads low for the wide one: a full calculation gives 39° to 43°, depending on how it weights light at steep angles. Heating is not included; at high current it bends the power curve down.`,
    ];
  },
  check(c) {
    const mirror = Math.log(1 / (0.95 * 0.05)) / (2 * 0.1);
    const slope = ((0.8 * mirror) / (mirror + 3)) * (hc_eV_nm / 980);
    const share = 1 / (1 + (Math.sqrt(0.05 / 0.95) * 0.05) / 0.95);
    return {
      text:
        `ln(1/R₁R₂)/2L is ${c.value(mirror, "cm⁻¹")}. A photon at 980 nm carries ${c.value(hc_eV_nm / 980, "eV")}. Eight in ten electrons yield one, and ${c.value((100 * mirror) / (mirror + 3), "%")} of those get out: ` +
        `${c.value(slope, "W/A")}.`,
      pass: Math.abs(mirror / c.out("mirrorLoss") - 1) < 1e-4 && Math.abs(slope / c.out("slopeEfficiency") - 1) < 1e-4 && Math.abs((100 * share) / c.out("frontShare") - 1) < 1e-3,
    };
  },
});
