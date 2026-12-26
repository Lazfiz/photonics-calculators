import { hc_eV_nm } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/semiconductor-bandgap",
  title: "Does a cooled InGaAs detector still see 1650 nm?",
  scenario:
    "An InGaAs detector that works up to about 1.7 µm at room temperature is cooled to −40 °C (233 K) to reduce its noise. " +
    "The measurement needs 1550 nm and 1650 nm. Does the detector still see both?",
  inputs: { temperature: 233 },
  results: ["egInGaAs", "edgeInGaAs"],
  steps(c) {
    return [
      `Cooling widens the band gap. At 233 K it is ${c.output("egInGaAs")}.`,
      `Light with a longer wavelength than hc/E_g = ${c.output("edgeInGaAs", 4)} has too little energy per photon and passes through.`,
      `1550 nm lies safely below the edge. 1650 nm lies ${c.value(1650 - c.out("edgeInGaAs"), "nm", 2)} above it, so the detector is nearly blind there.`,
      "For 1650 nm the detector has to stay warmer, or it needs a material with a smaller gap. The real edge is not perfectly sharp, so a weak response remains just above it.",
    ];
  },
  check(c) {
    const x = 0.47;
    const gap = x * c.out("egGaAs") + (1 - x) * c.out("egInAs") - 0.477 * x * (1 - x);
    return {
      text:
        `The gap follows from the two components: 0.47 × ${c.output("egGaAs")} (GaAs) + 0.53 × ${c.output("egInAs")} (InAs) − 0.477 × 0.47 × 0.53 = ${c.value(gap, "eV")}. ` +
        `With hc = ${c.value(hc_eV_nm, "eV·nm", 4)} the edge is at ${c.value(hc_eV_nm / gap, "nm", 4)}.`,
      pass: Math.abs(hc_eV_nm / gap / c.out("edgeInGaAs") - 1) < 1e-4,
    };
  },
});
