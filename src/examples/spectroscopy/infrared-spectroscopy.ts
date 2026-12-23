import { c as c0, m_u } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/infrared-spectroscopy",
  title: "Choosing a laser line for a carbon monoxide sensor",
  scenario:
    "A gas sensor is to detect carbon monoxide at room temperature through its strongest infrared band. Which line should the laser hit? " +
    "The bond strength serves as the check; Bruker's infrared guide prints 18.56 N/cm for CO.",
  inputs: { molecule: "co", band: 1, temperature: 296 },
  results: [["strongestRLine", 5], ["bandOrigin", 5], "forceConstant"],
  steps(c) {
    const R = c.out("strongestRLine");
    return [
      `The bond vibrates at ${c.output("bandOrigin", 5)}, ${c.output("bandOriginWavelength", 4)}. There is no absorption at exactly that point: the molecule must also ` +
        "change its rotation.",
      `At 296 K most molecules rotate with J = ${c.output("mostPopulatedJ", 1)}, so the strongest line of the upper branch starts there. It is R(${c.output("strongestRJ", 1)}) at ` +
        `${c.output("strongestRLine", 5)}, or ${c.value(1e4 / R, "µm", 4)}.`,
      `The two lines nearest the band centre, ${c.output("r0", 5)} and ${c.output("p1", 5)}, are weaker.`,
      `Molecules with carbon-13 absorb ${c.value(Math.abs(c.out("isotopeShift")), "cm⁻¹")} lower, so they hardly disturb the measurement. Water and CO₂ lines close by are not part of the page.`,
    ];
  },
  check(c) {
    const mu = ((12 * 15.9949) / (12 + 15.9949)) * m_u;
    const k = mu * (2 * Math.PI * c0 * c.out("fundamental") * 100) ** 2;
    return {
      text:
        `The guide's value follows from the observed band: μ(2πcν)² at ${c.output("fundamental", 5)} is ${c.value(k / 100, "N/cm", 4)}, printed as 18.56 N/cm. ` +
        `The page's own ${c.value(c.out("forceConstant") / 100, "N/cm", 4)} belongs to the harmonic frequency, ${c.output("harmonicFrequency", 5)}, which is higher.`,
      pass: Math.abs(k / 100 - 18.56) < 0.01 && c.out("forceConstant") > k,
    };
  },
});
