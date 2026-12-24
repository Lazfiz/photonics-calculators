import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/jacquinot",
  title: "Aperture of an infrared FTIR at 0.5 cm⁻¹",
  scenario:
    "An FTIR spectrometer moves its mirror until the paths differ by 2 cm and measures up to 4000 cm⁻¹. Its collimator has a focal length of 100 mm. " +
    "How large may the source aperture be, and what does a grating instrument need for the same resolution?",
  inputs: { maxOPD: 2, wavenumber: 4000, focalLength: 100, gratingFocal: 250 },
  results: ["resolution", "resolvingPower", "fieldStop", "slitWidth", "jacquinotAdvantage"],
  steps(c) {
    return [
      `A path difference of 2 cm resolves ${c.output("resolution")}. At 4000 cm⁻¹ that is a resolving power of ${c.output("resolvingPower")}.`,
      `Light at an angle has a slightly shorter path difference. To keep the line sharp, the aperture may be ${c.output("fieldStop")} wide.`,
      `A grating instrument with 250 mm focal length needs a slit of ${c.output("slitWidth")} for the same task.`,
      `Per area of the optics the FTIR accepts ${c.value(c.out("jacquinotAdvantage"), "times")} as much light. At lower resolution the aperture may open further, and most instruments switch it with the setting.`,
    ];
  },
  check(c) {
    const angle = c.out("fieldStop") / 2 / 100;
    const shorter = 2e4 * (1 - Math.cos(angle));
    return {
      text:
        `At the edge of the aperture the light is ${c.value(1000 * angle, "mrad")} off axis. Its path difference is shorter by 2 cm × α²/2 = ${c.value(shorter, "µm")}, ` +
        "one wave at 4000 cm⁻¹ (2.5 µm). That is the usual limit.",
      pass: Math.abs(shorter / 2.5 - 1) < 0.01,
    };
  },
});
