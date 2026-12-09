import { LIMIT_LABELS } from "../../components/eye-limit-labels";
import { eyeLimits } from "../../physics/laser-safety/eye-exposure-limits";
import { limitMaxIrradiance, nominalOcularHazardDistance, roundBeam } from "../../physics/laser-safety/hazard-distance";
import { defineExample, type ExampleContext } from "../types";

/** The limit that sets the NOHD, the irradiance it allows and the pupil it is averaged over, from the page's physics. */
function governing(c: ExampleContext) {
  const lambda = (c.inputs.wavelength as number) * 1e-9;
  const t = c.inputs.exposure as number;
  const beam = roundBeam((c.inputs.beamDia as number) * 1e-3, (c.inputs.divergence as number) * 1e-3);
  const kind = nominalOcularHazardDistance(lambda, (c.inputs.power as number) * 1e-3, beam, t).limiting;
  const limit = eyeLimits(lambda).find((l) => l.kind === kind);
  const aperture = limit?.apertures.find((a) => a.t0 <= t && t <= a.t1);
  if (!kind || !limit || !aperture) throw new Error("NOHD example: no governing limit");
  return { kind, eMax: limitMaxIrradiance(limit, t), pupilMm: aperture.d * Math.pow(t, aperture.q) * 1e3 };
}

export default defineExample({
  href: "/laser-safety/nohd",
  title: "Green DPSS laser on an open optical table",
  scenario:
    "A 5 W, 532 nm laser runs on an open table in a lab with a door to the corridor. The safety officer needs the " +
    "distance beyond which an accidental look into the direct beam stays within the exposure limit. The beam is " +
    "visible, so the blink reflex ends the exposure within 0.25 s.",
  inputs: { power: 5000, wavelength: 532, exposure: 0.25, beamDia: 2, divergence: 1.2, beamDefinition: "1/e2", beamGrowth: "gaussian" },
  results: ["nohd", "diameterAtNohd"],
  steps(c) {
    const g = governing(c);
    return [
      `At 532 nm and 0.25 s the ${LIMIT_LABELS[g.kind].toLowerCase()} limit governs. ICNIRP 2013 allows ` +
        `${c.value(g.eMax, "W/m²")}, averaged over a ${c.value(g.pupilMm, "mm", 2)} pupil.`,
      `The beam is safe once it is wide enough that the power falling inside that pupil stays under the limit. For ` +
        `${c.input("power")} that takes a 1/e² diameter of ${c.output("diameterAtNohd")}.`,
      `The beam grows as D(r) = √(a² + (rφ)²) from a = ${c.input("beamDia")} with φ = ${c.input("divergence")}. ` +
        `It reaches ${c.output("diameterAtNohd")} at r = √(D² − a²)/φ = ${c.output("nohd")}: the NOHD.`,
    ];
  },
  check(c) {
    const g = governing(c);
    const D = c.out("diameterAtNohd");
    const inPupilW = ((c.inputs.power as number) * 1e-3) * (1 - Math.exp((-2 * g.pupilMm ** 2) / D ** 2));
    const irradiance = inPupilW / ((Math.PI / 4) * (g.pupilMm * 1e-3) ** 2);
    return {
      text:
        `At the NOHD a ${c.value(g.pupilMm, "mm", 2)} pupil in the middle of the ${c.output("diameterAtNohd")} beam ` +
        `collects P(1 − exp(−2d²/D²)) = ${c.value(inPupilW * 1e3, "mW")}. Over the pupil's area that is ` +
        `${c.value(irradiance, "W/m²")}, the limit itself, as it should be at the edge of the hazard zone.`,
      pass: Math.abs(irradiance / g.eMax - 1) < 1e-6,
    };
  },
});
