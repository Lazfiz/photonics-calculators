import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/telecentricity",
  title: "Measuring a 10 mm part that sits 0.5 mm too low",
  scenario:
    "A camera measures parts 10 mm wide at half size. The parts vary in height by 0.5 mm. An ordinary lens has its entrance pupil " +
    "200 mm away; a telecentric one keeps its rays parallel to 0.1°. The tolerance is 10 µm on the part.",
  inputs: { magnification: 0.5, na: 0.025, wavelength: 550, blur: 10, fieldHeight: 5, pupilDistance: 200, dz: 0.5, slope: 0.1 },
  results: ["ordinary", "telecentric", "ordinaryShift", "teleShift", "dofTotal"],
  steps(c) {
    const onPart = (percent: number) => (Math.abs(percent) / 100) * 10000;
    return [
      `A part farther away looks smaller. With the ordinary lens the image shrinks by Δz/(s + Δz), a change of ${c.output("ordinary")}.`,
      `On a 10 mm part that is ${c.value(onPart(c.out("ordinary")), "µm")}, more than the tolerance.`,
      `With the telecentric lens the change is ${c.output("telecentric")}, or ${c.value(onPart(c.out("telecentric")), "µm")}. That fits.`,
      `Both lenses keep the part in focus: the depth of field is ${c.output("dofTotal")} in total, so a sharp image does not prove a true size.`,
    ];
  },
  check(c) {
    const s = c.inputs.pupilDistance as number, h = c.inputs.fieldHeight as number;
    const shift = 0.5 * s * (h / (s + 0.5) - h / s) * 1000;
    return {
      text:
        `By similar triangles the ray from the edge of the part has a slope of 5/200 before and 5/200.5 after the shift. On the sensor the ` +
        `edge moves by ${c.value(shift, "µm")}, which the page gives too.`,
      pass: Math.abs(shift - c.out("ordinaryShift")) < 1e-3,
    };
  },
});
