import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/adaptive-optics",
  title: "Correcting D/r₀ = 10 with modes or with a 32 × 32 mirror",
  scenario:
    "A telescope sees turbulence with D/r₀ = 10 at 550 nm. Two options are on the table: correct the first 15 Zernike " +
    "modes, or a continuous-facesheet mirror with 32 actuators across the pupil and 5 µm stroke.",
  inputs: { wavelength: 550, dr0: 10, numZernike: 15, dmActuators: 32, dmStroke: 5, dmType: "continuous" },
  results: ["openVariance", "strehlOpen", "strehlModal", "strehlZonal", "strokeNeeded"],
  steps(c) {
    return [
      `Uncorrected, the phase variance is 1.03 (D/r₀)^(5/3) = ${c.output("openVariance")}, an rms path error of ` +
        `${c.output("openRms")}. The long-exposure Strehl ratio is ${c.output("strehlOpen")}.`,
      `Correcting 15 modes leaves ${c.output("modalVariance")}, a Strehl ratio of ${c.output("strehlModal")}.`,
      `The 32-actuator mirror's pitch is ${c.output("pitchOverR0")} r₀, and its fitting error is ` +
        `${c.output("zonalVariance")}: a Strehl ratio of ${c.output("strehlZonal")}, before servo and sensor errors.`,
      `It needs ${c.output("strokeNeeded")} of stroke with tip-tilt removed, well within 5 µm.`,
    ];
  },
  check(c) {
    const dr0 = c.inputs.dr0 as number;
    const open = 1.0299 * dr0 ** (5 / 3);
    const zonal = 0.28 * (dr0 / (c.inputs.dmActuators as number)) ** (5 / 3);
    return {
      text:
        `Noll's 1.0299 (D/r₀)^(5/3) = ${c.value(open, "rad²")}, and the fitting error κ(d/r₀)^(5/3) = 0.28 × (10/32)^(5/3) = ` +
        `${c.value(zonal, "rad²", 3)}.`,
      pass: Math.abs(open / c.out("openVariance") - 1) < 1e-4 && Math.abs(zonal / c.out("zonalVariance") - 1) < 1e-9,
    };
  },
});
