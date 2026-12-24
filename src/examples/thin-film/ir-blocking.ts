import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/ir-blocking",
  title: "Infrared-blocking filter in front of a camera chip",
  scenario:
    "A colour camera also sees near infrared, which spoils its colours. A coating of TiO₂ and SiO₂ layers on glass is to block 700 to 1100 nm and pass 420 to 650 nm. " +
    "How many layers does a first design take?",
  inputs: { nH: 2.35, nL: 1.45, blockFrom: 700, blockTo: 1100, passFrom: 420, passTo: 650, pairs: 10 },
  results: [["stackCount", 1], ["layerCount", 2], "meanReflectance", "meanTransmittance"],
  steps(c) {
    return [
      `One stack of quarter-wave layers cannot cover the whole infrared band. The design needs ${c.value(c.out("stackCount"), "stacks", 1)} with ten periods each, ${c.value(c.out("layerCount"), "layers", 2)} in total.`,
      `They reflect ${c.output("meanReflectance")} of the infrared on average and never less than ${c.output("minReflectance")}.`,
      `The visible passes with ${c.output("meanTransmittance")} on average. At some wavelengths it drops to ${c.output("minTransmittance")}, because the stack ripples.`,
      `The edge lies at ${c.output("edgeWavelength")}. It moves towards the blue for slanted light, so the corners of the image see another edge than the centre. Fine tuning of the layers reduces the ripple.`,
    ];
  },
  check(c) {
    const g = (2 / Math.PI) * Math.asin((2.35 - 1.45) / (2.35 + 1.45)), reach = (1 + g) / (1 - g);
    return {
      text:
        `A quarter-wave stack of these materials reflects from λ₀/(1 + Δg) to λ₀/(1 − Δg) with Δg = (2/π)·asin(0.90/3.80) = ${c.value(g, "")}. One stack covers a wavelength ratio of ${c.value(reach, "")}. ` +
        `The band needs 1100/700 = ${c.value(1100 / 700, "")}: more than one stack and less than ${c.value(reach ** 2, "")} for two.`,
      pass: reach < 1100 / 700 && reach ** 2 > 1100 / 700 && c.out("stackCount") === 2,
    };
  },
});
