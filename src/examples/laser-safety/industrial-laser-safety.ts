import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/industrial-laser-safety",
  title: "Stray light from a 1 kW welding head",
  scenario:
    "A 1 kW fibre laser at 1070 nm welds aluminium, which is assumed to scatter 60 % of the light. An operator stands 1 m from the weld. " +
    "Is the scattered light a hazard, and what if the direct beam escapes?",
  inputs: { power: 1000, materialReflectivity: 60, workingDistance: 1 },
  results: ["diffuseDistance", "diffuseRatio", "odDiffuse", "nohdDirect", "odDirect"],
  steps(c) {
    return [
      `The weld sends ${c.output("reflectedPower")} back into the room. At 1 m this is ${c.output("diffuseRatio")} times the limit for 10 s.`,
      `Scattered light alone is a hazard out to ${c.output("diffuseDistance")}. Eyewear against it needs an optical density of ${c.output("odDiffuse")}.`,
      `The unfocused direct beam is another matter: a hazard over ${c.value(c.out("nohdDirect") / 1000, "km")}, needing an optical density of ${c.output("odDirect")}. It would also burn through most eyewear, so only an enclosure helps.`,
      "The scattered part assumes a matt surface. Molten or bright aluminium throws narrow reflections that carry far more, and neither these nor burns, fumes and ultraviolet from the plume are in the result. " +
        "None of the figures clears a place to stand.",
    ];
  },
  check(c) {
    const irradiance = 600 / Math.PI;
    const w = (c.out("nohdDirect") * 0.002) / 2;
    const direct = 2000 / (Math.PI * w ** 2);
    return {
      text:
        `A matt surface sends ρP/(πr²) = ${c.value(irradiance, "W/m²")} straight back at 1 m. The limit of ICNIRP 2013 for 10 s is 50 W/m², ${c.value(irradiance / 50, "")} times less, ` +
        `and it is reached at √${c.value(irradiance / 50, "")} = ${c.value(Math.sqrt(irradiance / 50), "m")}. The direct beam falls to ${c.value(direct, "W/m²")} at the distance quoted.`,
      pass: Math.abs(irradiance / 50 / c.out("diffuseRatio") - 1) < 0.01 && Math.abs(Math.sqrt(irradiance / 50) / c.out("diffuseDistance") - 1) < 0.01 && Math.abs(direct / 50 - 1) < 0.02,
    };
  },
});
