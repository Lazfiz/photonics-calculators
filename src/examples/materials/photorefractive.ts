import { k_B, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/materials/photorefractive",
  title: "Amplifying a weak beam in lithium niobate",
  scenario:
    "Two beams of a HeNe laser at 633 nm cross in a 10 mm lithium niobate crystal at 40°. The signal is 100 times weaker than the pump. " +
    "How much power can the pump pass to the signal through the grating they write?",
  inputs: { material: "linbo3", wavelength: 633, angle: 40, length: 10, ratio: 100 },
  results: ["period", "Esc", "deltaN", "gamma", "signalGain"],
  steps(c) {
    return [
      `The beams form fringes with a period of ${c.output("period")}. Electrons diffuse out of the bright fringes and leave a space-charge field of ${c.output("Esc")}.`,
      `Through the electro-optic effect the field writes an index grating of ${c.output("deltaN")} at full fringe contrast. This tiny grating acts over many thousands of wavelengths.`,
      `The coupling gain is ${c.output("gamma")}. Over 10 mm the signal grows ${c.value(c.out("signalGain"), "times")}.`,
      "This is the steady state. Lithium niobate can take minutes or longer to reach it, and in iron-doped crystals a photovoltaic current adds to the field. That current is not included here.",
    ];
  },
  check(c) {
    const field = (2 * Math.PI * k_B * 295) / (q * c.out("period") * 1e-6);
    const G = Math.exp(c.out("gamma"));
    const gain = (101 * G) / (100 + G);
    return {
      text:
        `Diffusion alone can build up a field of 2πkT/(qΛ) = ${c.value(field / 1e3, "kV/m")}; the traps hold it below that. ` +
        `Without pump depletion the gain would be e^(ΓL) = ${c.value(G, "")}. The pump has only 100 times the signal's power, and sharing it gives ${c.value(gain, "")}.`,
      pass: Math.abs(field / 1e3 / c.out("ED") - 1) < 1e-6 && c.out("Esc") < field / 1e3 && Math.abs(gain / c.out("signalGain") - 1) < 1e-6,
    };
  },
});
