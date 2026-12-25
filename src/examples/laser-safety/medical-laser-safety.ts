import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/medical-laser-safety",
  title: "Surgical CO₂ laser: how far does the hazard reach?",
  scenario:
    "A surgical CO₂ laser of 20 W is focused by its handpiece to a 0.3 mm spot, 125 mm behind the lens. It cuts with a dwell time of 50 ms. " +
    "How large is the zone in which staff need eyewear if the beam misses the tissue?",
  inputs: { power: 20000, wavelength: 10600, beamDia: 10, focalLength: 125, spotSize: 0.3, exposureTime: 0.05, targetSize: 50 },
  results: ["powerDensity", "relaxationTime", "nohd", "odFocus"],
  steps(c) {
    return [
      `In the focus the power density is ${c.value(c.out("powerDensity") / 1e3, "kW/cm²")}, enough to vaporise tissue.`,
      `A vessel of 50 µm cools within ${c.output("relaxationTime")}. The dwell time is ${c.value(50 / c.out("relaxationTime"), "times", 2)} longer, so heat spreads into the surroundings. A shorter pulse would cut more cleanly.`,
      `Behind the focus the beam spreads by ${c.output("divergence")}. At a distance of ${c.output("nohd")} the direct beam has fallen to the eye limit for 10 s. Everyone within that distance needs eyewear.`,
      `For the beam at its focus the eyewear needs an optical density of ${c.output("odFocus")}. Reflections from shiny instruments are not covered, and neither are burns of the skin or fire.`,
    ];
  },
  check(c) {
    const w = (0.08 * c.out("nohd")) / 2;
    const E = (2 * 20) / (Math.PI * w ** 2);
    return {
      text:
        `At ${c.output("nohd")} the beam has spread to a diameter of ${c.value(200 * w, "cm")}. The irradiance in its middle is 2P/(πw²) = ${c.value(E, "W/m²")}, ` +
        "in line with the limit of 1000 W/m² for long exposures at 10.6 µm.",
      pass: Math.abs(E / 1000 - 1) < 0.02,
    };
  },
});
