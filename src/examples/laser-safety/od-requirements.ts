import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/od-requirements",
  title: "Eyewear OD for a 5 W, 532 nm beam",
  scenario:
    "A 5 W continuous 532 nm laser has a 3 mm beam (1/e² diameter). The eyewear must hold the exposure below the " +
    "0.25 s limit for visible light, 18 t^0.75 J/m² over a 7 mm pupil, which is 2.55 mW/cm² (rounded).",
  inputs: {
    power: 5000, beamDiameter: 3, beamDefinition: "1/e2", validatedMpeIrradiance: 0.00255, aperture: 7, safetyFactor: 1,
  },
  results: ["irradiance", "od", "powerBehindFilter"],
  steps(c) {
    return [
      "The limit is averaged over a 7 mm aperture. The 3 mm beam fits inside it, so almost all 5 W pass through, " +
        `spread over the aperture's area: ${c.output("irradiance")}.`,
      `That is ${c.value(c.out("irradiance") / c.out("target"), "", 3)} times the limit, so the filter needs ` +
        `OD = log₁₀(E/limit) = ${c.output("od")}. Eyewear is sold in whole OD steps, so choose OD 4 or more.`,
      `At exactly OD ${c.output("od")}, ${c.output("powerBehindFilter")} would reach the eye.`,
    ];
  },
  check(c) {
    const r = (c.inputs.aperture as number) / 20; // cm
    const E = (c.inputs.power as number) / 1000 / (Math.PI * r * r);
    const od = Math.log10(E / (c.inputs.validatedMpeIrradiance as number));
    const allowed = (c.inputs.validatedMpeIrradiance as number) * Math.PI * r * r * 1000;
    return {
      text:
        `5 W / (π × 0.35² cm²) = ${c.value(E, "W/cm²")} and log₁₀(${c.value(E, "", 4)}/0.00255) = ${c.value(od, "", 4)}. ` +
        `The power behind the filter equals the limit times the aperture area, ${c.value(allowed, "mW")}.`,
      pass: Math.abs(E / c.out("irradiance") - 1) < 1e-3 && Math.abs(od - c.out("od")) < 1e-3 &&
        Math.abs(allowed / c.out("powerBehindFilter") - 1) < 1e-3,
    };
  },
});
