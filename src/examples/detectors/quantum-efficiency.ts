import { c as C, h, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/quantum-efficiency",
  title: "Silicon photodiode QE at 905 nm for a lidar receiver",
  scenario:
    "A 905 nm lidar receiver uses a silicon PIN photodiode with a 30 µm collecting layer, a 100 µm diffusion length in " +
    "the substrate and an AR coating that reflects 2 %. Its datasheet promises about 0.6 A/W at 905 nm.",
  inputs: {
    material: "si", surface: "ar", thickness: 30, diffusionLength: 100, deadLayer: 0, reflectance: 0.02, fillFactor: 1,
    microlensGain: 1, probeWavelength: 905,
  },
  results: ["probeQe", "probeResponsivity"],
  steps(c) {
    return [
      `${c.output("probeReflectance")} of the light reflects at the surface; the rest enters the silicon.`,
      "Near the band edge silicon absorbs weakly, so a 30 µm layer collects only part of the light. Carriers made " +
        "deeper, in the substrate, count when they diffuse back to the layer within a diffusion length.",
      `Together that is a quantum efficiency of ${c.output("probeQe")} at ${c.input("probeWavelength")}.`,
      `The responsivity is η qλ/(hc) = ${c.output("probeResponsivity")}.`,
    ];
  },
  check(c) {
    const eta = c.out("probeQe") / 100;
    const lambda = (c.inputs.probeWavelength as number) * 1e-9;
    const resp = (eta * q * lambda) / (h * C);
    return {
      text:
        `${c.value(eta, "", 3)} × q × 905 nm/(hc) = ${c.value(resp, "A/W")}, close to the datasheet's 0.6 A/W, and the QE ` +
        `stays under the ${c.value(100 * (1 - (c.inputs.reflectance as number)), "%")} that gets past the AR coating.`,
      pass: Math.abs(resp / c.out("probeResponsivity") - 1) < 1e-9 && eta < 1 - (c.inputs.reflectance as number) &&
        Math.abs(resp - 0.6) < 0.06,
    };
  },
});
