import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/illumination",
  title: "Setting the condenser for a 20×/0.5 objective",
  scenario:
    "A microscope with a 20×/0.5 objective and eyepieces of field number 22 is set up for Köhler illumination. The condenser is closed to an NA of 0.4 to raise the contrast. " +
    "How far should its diaphragm open, and what does the contrast cost?",
  inputs: { objMag: 20, objNa: 0.5, condenserNa: 0.4, fieldNumber: 22 },
  results: ["fieldOfView", "irisDiameter", "irisFill", "abbePeriod"],
  steps(c) {
    return [
      `The eyepiece shows ${c.value(c.out("fieldOfView") / 1000, "mm")} of the sample. The field diaphragm is opened just to the edge of that circle.`,
      `The condenser diaphragm is set to ${c.output("irisDiameter")}. Its image then fills ${c.output("irisFill")} of the back of the objective, which can be checked with an eyepiece removed.`,
      `Filling 70 to 80 % is the usual compromise. The finest grating still resolved has a period of ${c.output("abbePeriod")}.`,
      `With the condenser fully open it would be ${c.value(550 / 1.0, "nm")}, but with less contrast.`,
    ];
  },
  check(c) {
    const back = 2 * 10 * 0.5;
    const image = 2 * 10 * 0.4;
    return {
      text:
        `The objective has a focal length of 200/20 = 10 mm and a back opening of 2 × 10 × 0.5 = ${c.value(back, "mm")}. The diaphragm image is ${c.value(image, "mm")} wide, ` +
        `${c.value((100 * image) / back, "%", 2)} of it. The period is λ/(0.5 + 0.4) = ${c.value(550 / 0.9, "nm")}.`,
      pass: Math.abs((100 * image) / back / c.out("irisFill") - 1) < 1e-6 && Math.abs(550 / 0.9 / c.out("abbePeriod") - 1) < 1e-6 && Math.abs(back / c.out("backAperture") - 1) < 1e-6,
    };
  },
});
