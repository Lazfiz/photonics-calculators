import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/pupil-matching",
  title: "Which eyepiece suits a 40× objective?",
  scenario:
    "A microscope has a 40× objective with NA 0.75 and a 10× eyepiece. A 20× eyepiece is on offer. " +
    "Would it show more?",
  inputs: { objectiveNA: 0.75, objectiveMag: 40, eyepieceMag: 10, eyePupil: 4 },
  results: ["magnification", "exitPupil", "usefulMin", "usefulMax", "eyepieceMax"],
  steps(c) {
    return [
      `The microscope magnifies ${c.output("magnification")}. For NA 0.75 the useful range is ${c.output("usefulMin")} to ${c.output("usefulMax")}, so the 10× eyepiece fits, near the lower end.`,
      `The light leaves the eyepiece as a disc of ${c.output("exitPupil")}. It fits through the 4 mm pupil of the eye, so nothing is cut off.`,
      `The upper end is reached with an eyepiece of ${c.output("eyepieceMax")}. With 20× the image would be larger and dimmer but show no new detail.`,
      "About 15× is the most that makes sense here. Finer detail needs an objective with a larger NA, not a stronger eyepiece.",
    ];
  },
  check(c) {
    const back = 2 * (200 / 40) * 0.75;
    const pupil = (back * (250 / 10)) / 200;
    return {
      text:
        `With a 200 mm tube lens the objective has a focal length of 5 mm and an opening of 2 × 5 mm × 0.75 = ${c.value(back, "mm")}. The 25 mm eyepiece images it at a scale of 25/200, which gives ${c.value(pupil, "mm")}.`,
      pass: Math.abs(pupil / c.out("exitPupil") - 1) < 1e-9,
    };
  },
});
