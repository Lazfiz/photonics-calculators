import { hc_eV_nm } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/spectral-response",
  title: "Can this photodiode data sheet be right?",
  scenario:
    "A data sheet promises 0.62 A/W at 850 nm for a silicon photodiode. Before it goes into a power meter, the figure is checked: is it possible, and does it fit silicon?",
  inputs: { measuredResponsivity: 0.62, measuredWavelength: 850 },
  results: ["impliedQe", "peakResponsivity", "peakWavelength", "halfLong"],
  steps(c) {
    return [
      `0.62 A/W at 850 nm means a quantum efficiency of ${c.output("impliedQe")}. A diode without gain must stay below 100 %, so the figure is possible.`,
      `The model of a silicon diode with 5 % reflection peaks at ${c.output("peakResponsivity")} near ${c.output("peakWavelength")}. The data sheet fits that.`,
      `At 650 nm the same diode gives ${c.output("responsivity650")}, although ${c.output("qe650")} of the photons count. Each red photon carries more energy, so a watt holds fewer of them.`,
      `Towards the infrared the response falls to half at ${c.output("halfLong")}. A 1064 nm beam would give a far weaker reading.`,
    ];
  },
  check(c) {
    const limit = 850 / hc_eV_nm;
    return {
      text:
        `The limit for one electron per photon at 850 nm is 850/1239.84 = ${c.value(limit, "A/W")}. The data sheet lies at ${c.value((100 * 0.62) / limit, "%")} of it. A promise of 0.72 A/W would have been wrong.`,
      pass: Math.abs((100 * 0.62) / limit / c.out("impliedQe") - 1) < 1e-4 && 0.72 > limit && c.out("peakResponsivity") < limit,
    };
  },
});
