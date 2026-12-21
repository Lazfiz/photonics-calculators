import { dmdDiffraction } from "../../physics/spatial-light-modulators/dmd-diffraction";
import { defineExample } from "../types";

const DEG = Math.PI / 180;

export default defineExample({
  href: "/spatial-light-modulators/dmd-diffraction",
  title: "Blazing a DMD for a 532 nm structured-illumination microscope",
  scenario:
    "A DLP6500 (7.56 µm pitch, 12° tilt, fill factor 0.92) is used as a pattern generator with a 532 nm laser. The " +
    "laser first comes in at 45°, the angle that suits the projector geometry. The DMD is a grating, so the angle decides " +
    "how much light reaches the order the optics collect.",
  inputs: { pitch: 7.56, tilt: 12, wavelength: 532, incidence: 45, fillFactor: 0.92, state: "on" },
  results: ["blazeOrder", "efficiency", "bestIncidence", ["bestOrder", 1], "bestOutput"],
  steps(c) {
    return [
      `The tilted mirrors reflect the beam to θi − 2γ = ${c.output("onAngle")}. In the grating formed by the mirror array ` +
        `that direction is order ${c.output("blazeOrder")}.`,
      `A whole number is blazed: one diffraction order lands on the mirror reflection and takes almost all the light. ` +
        `${c.output("blazeOrder")} is close to n + ½, the worst case: most of the light splits among the four orders ` +
        `around it, and the strongest carries ${c.output("efficiency")} of the power.`,
      `Moving the incidence to ${c.output("bestIncidence")} blazes order ${c.output("bestOrder", 1)}, which leaves at ` +
        `${c.output("bestOutput")}.`,
    ];
  },
  check(c) {
    const blazed = dmdDiffraction({
      pitch: (c.inputs.pitch as number) * 1e-6, tilt: (c.inputs.tilt as number) * DEG, lambda: (c.inputs.wavelength as number) * 1e-9,
      incidence: c.out("bestIncidence") * DEG, fillFactor: c.inputs.fillFactor as number, state: "on",
    });
    const f = c.inputs.fillFactor as number;
    const efficiency = 100 * (blazed.nearest?.efficiency ?? NaN);
    return {
      text:
        `Rerun at ${c.output("bestIncidence")}, the mirror reflection is order ${c.value(blazed.blazeOrder, "", 4)} and the ` +
        `nearest order carries ${c.value(efficiency, "%")}: the fill factor squared, F² = ${c.value(100 * f * f, "%")}, the most ` +
        `any order can get.`,
      pass: Math.abs(blazed.blazeOrder - Math.round(blazed.blazeOrder)) < 1e-6 && Math.abs(efficiency - 100 * f * f) < 0.01,
    };
  },
});
