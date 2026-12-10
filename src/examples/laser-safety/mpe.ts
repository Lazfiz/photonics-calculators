import { LIMIT_LABELS } from "../../components/eye-limit-labels";
import { eyeLimits } from "../../physics/laser-safety/eye-exposure-limits";
import { limitMaxIrradiance } from "../../physics/laser-safety/hazard-distance";
import { defineExample, type ExampleContext } from "../types";

/** The limit with the lowest allowed irradiance at the example's wavelength and time: the one in force. */
function governing(c: ExampleContext) {
  const t = c.inputs.exposure as number;
  const limits = eyeLimits((c.inputs.wavelength as number) * 1e-9).map((l) => ({ kind: l.kind, e: limitMaxIrradiance(l, t) }));
  const lowest = limits.sort((a, b) => a.e - b.e)[0];
  if (!lowest) throw new Error("MPE example: no limit");
  return { label: LIMIT_LABELS[lowest.kind].toLowerCase(), others: limits.slice(1) };
}

export default defineExample({
  href: "/laser-safety/mpe",
  title: "Exposure limit for an invisible 1064 nm alignment beam",
  scenario:
    "An Nd:YAG beam at 1064 nm is being aligned on an open table. The beam is invisible, so no blink reflex cuts an " +
    "accidental exposure short; laser-safety practice takes 10 s for unintended viewing in the near infrared.",
  inputs: { wavelength: 1064, exposure: 10 },
  results: ["radiantExposure", "irradiance", ["aperture", 2], "maxPowerNarrowBeam"],
  steps(c) {
    return [
      `At ${c.input("wavelength")} the light passes the cornea and lens and is focused on the retina, so the ` +
        `${governing(c).label} limit governs. For ${c.input("exposure")} ICNIRP 2013 allows a radiant exposure of ` +
        `${c.output("radiantExposure")}.`,
      `Spread evenly over the ${c.input("exposure")}, that is an irradiance of H / t = ${c.output("irradiance")}.`,
      `The limit is averaged over a ${c.output("aperture", 2)} aperture, the dark-adapted pupil. A beam narrower than that ` +
        `puts all its power through it, so it stays within the limit up to ${c.output("maxPowerNarrowBeam")}.`,
    ];
  },
  check(c) {
    const d = c.out("aperture") * 1e-3;
    const area = (Math.PI * d * d) / 4;
    const power = c.out("irradiance") * area * 1e3;
    return {
      text:
        `The power limit is the irradiance limit times the aperture's area: ${c.output("irradiance")} × π(${c.output("aperture", 2)})²/4 ` +
        `= ${c.value(power, "mW")}. A few milliwatts of 1064 nm is all it takes, which is why near-infrared alignment needs eyewear.`,
      pass: Math.abs(power / c.out("maxPowerNarrowBeam") - 1) < 1e-6 && governing(c).label.startsWith("retina, thermal"),
    };
  },
});
