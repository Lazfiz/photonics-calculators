import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/diode-laser-safety",
  title: "Bare 808 nm diode without a lens",
  scenario:
    "A 200 mW laser diode at 808 nm is tested on a bench without its lens. The data sheet gives divergences of 10° and 30°, measured at half maximum. " +
    "The light is almost invisible. How far does the hazard reach for the naked eye?",
  inputs: { angleDefinition: "fwhm", power: 200, beamDia: 0.05, divergenceH: 175, divergenceV: 524 },
  results: ["nohd", "slowSizeAtNohd", "fastSizeAtNohd", "opticalDensity"],
  steps(c) {
    return [
      "The angles at half maximum are first converted to the 1/e² width, which is 1.7 times larger. The limit is for 10 s, because nobody blinks at light they can hardly see.",
      `The beam spreads quickly. At ${c.output("nohd")} it has become ${c.output("slowSizeAtNohd")} by ${c.output("fastSizeAtNohd")} wide and falls to the limit.`,
      `Closer than that, eyewear is needed: an optical density of ${c.output("opticalDensity")} right at the diode. ` +
        "That value is set by the cornea: a beam only 50 µm wide puts all its power on one tiny spot.",
      "The short distance holds only for the bare diode. A collimating lens can carry the hazard over more than a hundred metres. A magnifier held to the eye, a common habit with small parts, " +
        "collects far more light than the naked eye. Reflections and longer exposure are not covered either.",
    ];
  },
  check(c) {
    const widen = Math.sqrt(2 / Math.LN2);
    const a = 0.025 + (0.175 * widen * c.out("nohd") * 1000) / 2, b = 0.025 + (0.524 * widen * c.out("nohd") * 1000) / 2;
    const peak = (2 * 0.2) / (Math.PI * a * b * 1e-6);
    const limit = 10 * 10 ** (0.002 * 108);
    return {
      text:
        `At that distance the beam peaks at 2P/(πab) = ${c.value(peak, "W/m²")}. The limit of ICNIRP 2013 for 10 s at 808 nm is 10 C_A = ${c.value(limit, "W/m²")}.`,
      pass: Math.abs(peak / limit - 1) < 0.02,
    };
  },
});
