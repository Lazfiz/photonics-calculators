import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/readout-noise",
  title: "One long exposure or many short ones?",
  scenario:
    "A cooled astronomy camera has 3 e⁻ read noise and 0.02 e⁻ of dark current per second and pixel. A faint nebula needs an hour of light. " +
    "Is 300 s per frame long enough?",
  inputs: { readNoise: 3, darkCurrent: 0.02, exposureTime: 300 },
  results: ["darkElectrons", "noiseFloor", "readNoiseLimitedSignal"],
  steps(c) {
    return [
      `In 300 s each pixel gathers ${c.output("darkElectrons")} of dark charge. Its shot noise is √6 = ${c.value(Math.sqrt(6), "e⁻")}.`,
      `Together with the read noise the floor is ${c.output("noiseFloor")}.`,
      `Dark noise overtakes read noise after ${c.value(9 / 0.02, "s")}. Beyond that, longer frames gain less and less.`,
      `The sky counts as well. Once sky and nebula bring more than ${c.output("readNoiseLimitedSignal")} per frame, their own shot noise exceeds the read noise and the frame is long enough.`,
    ];
  },
  check(c) {
    const twelve = Math.sqrt(12) * c.out("noiseFloor"), one = Math.sqrt(9 + 0.02 * 3600), short = Math.sqrt(120 * (9 + 0.02 * 30));
    return {
      text:
        `Over the hour, twelve such frames add up to a floor of ${c.value(twelve, "e⁻")}. A single frame of 3600 s would have ${c.value(one, "e⁻")}, and 120 frames of 30 s would have ${c.value(short, "e⁻")}.`,
      pass: one < twelve && twelve < short && Math.abs(Math.hypot(3, Math.sqrt(6)) / c.out("noiseFloor") - 1) < 1e-9,
    };
  },
});
