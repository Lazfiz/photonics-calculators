import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/optical-density",
  title: "Eyewear for a 2 W Nd:YAG beam",
  scenario:
    "A technician aligns a 2 W, 1064 nm beam that is 3 mm across. The beam is invisible, so there is no blink reflex: " +
    "the exposure time is 10 s. The lab adds a safety factor of 10 to every limit, as the page does by default.",
  inputs: { wavelength: 1064, power: 2000, beamDiam: 3, exposure: 10, safetyFactor: 10, beamDefinition: "1/e2" },
  results: ["od", "odWithoutSafetyFactor", "maxPower"],
  steps(c) {
    const pMax = c.out("maxPower") * (c.inputs.safetyFactor as number);
    return [
      `At 1064 nm and 10 s, a ${c.input("beamDiam")} beam stays within the ICNIRP 2013 eye limits up to ` +
        `P_max = ${c.value(pMax, "mW")}.`,
      `A filter has to cut ${c.input("power")} down to that: OD = log₁₀(P / P_max) = ${c.output("odWithoutSafetyFactor")}.`,
      `The safety factor of 10 divides the limit by 10, which adds log₁₀ 10 = 1: OD = ${c.output("od")}. ` +
        `Eyewear is rated in whole steps, so it needs OD ${Math.ceil(c.out("od"))} or more at 1064 nm.`,
    ];
  },
  check(c) {
    const rated = Math.ceil(c.out("od"));
    const through = (c.inputs.power as number) * 10 ** -rated;
    return {
      text:
        `Behind OD ${rated} eyewear the beam carries ${c.input("power")} × 10⁻${[...String(rated)].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("")} = ${c.value(through, "mW")}, ` +
        `under the ${c.output("maxPower")} that the limit allows with the safety factor.`,
      pass: through <= c.out("maxPower"),
    };
  },
});
