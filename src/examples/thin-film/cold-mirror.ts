import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/cold-mirror",
  title: "Cold mirror for a projection lamp",
  scenario:
    "A lamp reflector should send the visible light forward and let the heat out through the back. The mirror must reflect 400 to 700 nm and pass 800 to 1200 nm. " +
    "It is made of layers with indices of 2.35 and 1.45, with ten periods in each stack.",
  inputs: { nH: 2.35, nL: 1.45, pairs: 10 },
  results: ["meanReflectance", "minReflectance", "meanTransmittance", ["layerCount", 2]],
  steps(c) {
    return [
      `One quarter-wave stack is too narrow for the whole visible range. The design puts ${c.value(c.out("stackCount"), "stacks", 1)} on top of each other, ${c.value(c.out("layerCount"), "layers", 2)} in all.`,
      `The visible band is reflected at ${c.output("meanReflectance")} on average.`,
      `The weakest point has ${c.output("minReflectance")}. The edge lies at ${c.output("edgeWavelength", 4)}, and the reflectance starts to drop just before it. A further period sharpens the edge.`,
      `The near infrared passes at ${c.output("meanTransmittance")}. This holds at normal incidence. At 45°, the usual angle for such a mirror, the edge moves to shorter wavelengths and red light is lost, so the design must be shifted beforehand.`,
    ];
  },
  check(c) {
    const half = (2 / Math.PI) * Math.asin((2.35 - 1.45) / (2.35 + 1.45));
    const one = (1 + half) / (1 - half);
    return {
      text:
        `The index step gives one stack a half width of ${c.value(100 * half, "%")} in frequency. Its long edge then lies at ${c.value(one, "times")} the short one. ` +
        `The band needs a ratio of 700/400 = ${c.value(700 / 400, "")}. One stack falls short, and two reach ${c.value(one ** 2, "")}.`,
      pass: one < 1.75 && one ** 2 > 1.75 && c.out("stackCount") === 2 && c.out("edgeWavelength") > 700 && c.out("edgeWavelength") < 720,
    };
  },
});
