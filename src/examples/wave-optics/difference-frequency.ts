import { c as c0, h } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/difference-frequency",
  title: "Reaching the methane band with two near-infrared lasers",
  scenario:
    "Methane absorbs strongly near 3.3 µm, where few lasers work. A 5 W beam at 1064 nm and a 0.5 W beam at 1550 nm are mixed in 20 mm of " +
    "periodically poled lithium niobate. Bao et al. (CLEO 2021, SM3A.6) give 3.3 µm for 1.06 and 1.55 µm.",
  inputs: { lambdaPump: 1064, lambdaSignal: 1550, crystalLength: 20, pumpPower: 5000, signalPower: 500, beamWaist: 150 },
  results: [["idlerWavelength", 4], "idlerPower", "qpmPeriod"],
  steps(c) {
    return [
      `The frequencies subtract: 1/λ_i = 1/λ_p − 1/λ_s gives ${c.output("idlerWavelength", 4)}.`,
      `The new light has ${c.value(c.out("idlerPower") / 1e3, "mW")}. That is little, but plenty for an absorption measurement.`,
      `The poling period has to be ${c.output("qpmPeriod")}, and it sets which wavelength comes out.`,
      `The output moves fast with the inputs: 1 nm more on the 1550 nm laser shifts it by ${c.value((c.out("idlerWavelength") / 1550) ** 2, "nm", 2)} the other way. ` +
        "That is a convenient way to scan across a gas line, as far as the poling still fits.",
    ];
  },
  check(c) {
    const idler = 1 / (1 / 1064 - 1 / 1550);
    const low = 1 / (1 / 1055 - 1 / 1555), high = 1 / (1 / 1065 - 1 / 1545);
    const photons = (c.out("idlerPower") * 1e-6 * idler * 1e-9) / (h * c0);
    const pump = (5 * 1064e-9) / (h * c0);
    return {
      text:
        `The paper's inputs are rounded to 10 nm, which leaves ${c.value(low / 1e3, "µm")} to ${c.value(high / 1e3, "µm")}: ${c.value(idler / 1e3, "µm", 4)} lies inside. ` +
        `Only ${c.value((100 * photons) / pump, "%", 2)} of the pump photons are split, so both inputs pass almost unchanged.`,
      pass: Math.abs(idler / c.out("idlerWavelength") - 1) < 1e-6 && idler > low && idler < high && photons / pump < 0.01,
    };
  },
});
