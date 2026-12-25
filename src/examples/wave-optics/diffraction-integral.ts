import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/diffraction-integral",
  title: "A dark spot in the middle of the light",
  scenario:
    "A widened HeNe beam falls on a round hole of 1 mm diameter. On a screen 197.5 mm behind it the centre of the light spot is black. " +
    "Is something blocking the beam?",
  inputs: { wavelength: 632.8, aperture: "circular", apertureSize: 500, propDist: 197.5, observationSize: 1000 },
  results: ["fresnelNumber", "onAxis", "farFieldDistance"],
  steps(c) {
    return [
      `The Fresnel number a²/(λz) counts the half-wave zones that the hole shows to the centre of the screen. Here it is ${c.value(c.out("fresnelNumber"), "")}.`,
      `Neighbouring zones arrive half a wave apart. With two of them, the light cancels: the centre has ${c.output("onAxis")} of the intensity in front of the hole.`,
      `At twice the distance, ${c.output("farFieldDistance")}, only one zone is left. The centre is then four times as bright as the beam without any hole.`,
      "Nothing blocks the beam. Moving the screen by a few centimetres brings the light back.",
    ];
  },
  check(c) {
    const path = Math.hypot(197.5e-3, 0.5e-3) - 197.5e-3;
    return {
      text:
        `Light from the edge of the hole travels √(z² + a²) − z = ${c.value(path * 1e9, "nm")} further than light from its centre. ` +
        "That is one full wavelength, which makes two half-wave zones.",
      pass: Math.abs((2 * path) / 632.8e-9 - c.out("fresnelNumber")) < 1e-3 && c.out("onAxis") < 1e-4,
    };
  },
});
