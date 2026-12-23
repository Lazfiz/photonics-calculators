import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/magnification",
  title: "A 40× objective on another maker's tube lens",
  scenario:
    "A 40×, 0.75 NA objective is designed for a 180 mm tube lens, so its focal length is 4.5 mm. It goes on a stand with a " +
    "200 mm tube lens, 10× eyepieces and a 0.63× camera adapter. The magnification printed on the barrel no longer holds.",
  inputs: { objFocal: 4.5, tubeFocal: 200, adapterMag: 0.63, eyepieceMag: 10, na: 0.75 },
  results: ["objectiveMag", "cameraMag", "visualMag", "exitPupil"],
  steps(c) {
    return [
      `The objective magnifies by f_TL/f_obj = 200/4.5 = ${c.output("objectiveMag")}, not 40×.`,
      `On the camera the adapter brings that to ${c.output("cameraMag")}. A scale bar calibrated for 40× would be wrong by ` +
        `${c.value((c.out("objectiveMag") / 40 - 1) * 100, "%")}.`,
      `Through the eyepieces the total is ${c.output("visualMag")}. The useful range for 0.75 NA, 500 to 1000 times the NA, ` +
        `is ${c.output("usefulMin")} to ${c.output("usefulMax")}, so the eye sees all the detail there is.`,
      `The exit pupil is ${c.output("exitPupil")} across.`,
    ];
  },
  check(c) {
    const eyepieceFocal = 250 / (c.inputs.eyepieceMag as number);
    const back = 2 * (c.inputs.objFocal as number) * (c.inputs.na as number);
    const pupil = (back * eyepieceFocal) / (c.inputs.tubeFocal as number);
    return {
      text:
        `The objective's back aperture is 2 f NA = ${c.value(back, "mm")}. The tube lens and the ${c.value(eyepieceFocal, "mm")} ` +
        `eyepiece image it at ${c.value(eyepieceFocal, "", 2)}/200 of that size: ${c.value(pupil, "mm")}, the exit pupil above.`,
      pass: Math.abs(pupil / c.out("exitPupil") - 1) < 1e-9,
    };
  },
});
