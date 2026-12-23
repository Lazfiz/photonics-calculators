import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/diffuse-reflection",
  title: "Looking at a 500 W beam on a beam block",
  scenario:
    "A 500 W fibre laser at 1070 nm hits a matt block that scatters half of the light. The spot is 5 mm across. Someone looks at " +
    "it from 0.5 m for up to 10 s.",
  inputs: {
    power: 500000, wavelength: 1070, beamDiameter: 5, surfaceReflectance: 0.5, viewingDistance: 0.5, exposureTime: 10,
  },
  results: ["irradiance", "ratio", "hazardDistance"],
  steps(c) {
    const scattered = ((c.inputs.power as number) / 1000) * (c.inputs.surfaceReflectance as number);
    return [
      `The scattered ${c.value(scattered, "W")} spreads over a hemisphere. At 0.5 m the eye receives ${c.output("irradiance")}.`,
      `The spot is not a point: it spans ${c.output("alpha")}, which raises the retinal limit ${c.output("correctionCE")} times.`,
      `The exposure is still ${c.output("ratio")} times the limit. It falls to the limit at ${c.output("hazardDistance")}, and ` +
        "the invisible beam gives no warning.",
      "The result covers only light scattered evenly by a matt surface. A shiny spot, a wet or melted patch, or a direct reflection " +
        "sends out a beam that is hazardous much farther away. The skin and the block itself are not covered either.",
    ];
  },
  check(c) {
    const scattered = ((c.inputs.power as number) / 1000) * (c.inputs.surfaceReflectance as number);
    const r = c.inputs.viewingDistance as number;
    const E = scattered / (Math.PI * r * r);
    const alpha = Math.SQRT1_2 * (c.inputs.beamDiameter as number) / r;
    return {
      text:
        `A matt surface sends ρP/(πr²) straight back: ${c.value(scattered, "W")} at 0.5 m gives ${c.value(E, "W/m²")}. The 1/e spot, ` +
        `${c.value((c.inputs.beamDiameter as number) * Math.SQRT1_2, "mm")} wide, spans ${c.value(alpha, "mrad")} from there.`,
      pass: Math.abs(E / c.out("irradiance") - 1) < 1e-3 && Math.abs(alpha / c.out("alpha") - 1) < 1e-6 &&
        c.out("ratio") > 1 && c.out("hazardDistance") > r,
    };
  },
});
