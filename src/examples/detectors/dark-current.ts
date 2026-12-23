import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/dark-current",
  title: "How cold a camera has to be for one-minute exposures",
  scenario:
    "A camera has 5 e⁻/s of dark current per pixel at 25 °C, doubling every 6.5 K, and 2 e⁻ of read noise. It will take " +
    "60 s exposures of faint luminescence. Is cooling to −20 °C enough?",
  inputs: { darkCurrent25: 5, tempFactor: 6.5, tempMin: -20, tempMax: 25, readNoise: 2, exposureTime: 60 },
  results: ["dcAtMin", "ratio", "crossoverTemp"],
  steps(c) {
    const charge = c.out("dcAtMin") * (c.inputs.exposureTime as number);
    return [
      `Cooling by 45 K divides the dark current by 2^(45/6.5) = ${c.output("ratio")}, to ${c.output("dcAtMin")}.`,
      `In 60 s that collects ${c.value(charge, "e⁻")}, whose shot noise is ${c.value(Math.sqrt(charge), "e⁻ rms")}. The read ` +
        "noise of 2 e⁻ is larger.",
      `The two are equal at ${c.output("crossoverTemp")}, and −20 °C is colder, so it is enough. Cooling further could lower the total ` +
        `noise by ${c.value((1 - 2 / Math.sqrt(4 + charge)) * 100, "%", 2)} at most.`,
    ];
  },
  check(c) {
    const at = (T: number) => (c.inputs.darkCurrent25 as number) * 2 ** ((T - 25) / (c.inputs.tempFactor as number)) * (c.inputs.exposureTime as number);
    const warm = at(25);
    const crossing = at(c.out("crossoverTemp"));
    return {
      text:
        `At the crossover temperature a 60 s exposure collects ${c.value(crossing, "e⁻")}, and √${c.value(crossing, "")} is the read noise. ` +
        `Uncooled, the pixel would collect ${c.value(warm, "e⁻")} with a noise of ${c.value(Math.sqrt(warm), "e⁻")}.`,
      pass: Math.abs(Math.sqrt(crossing) - (c.inputs.readNoise as number)) < 1e-9 && c.out("crossoverTemp") > -20 && c.out("crossoverTemp") < 25,
    };
  },
});
