import { crystalBirefringence } from "../../physics/polarization/uniaxial";
import { defineExample } from "../types";

export default defineExample({
  href: "/polarization/waveplate-order",
  title: "A quartz quarter-wave plate about 1 mm thick",
  scenario:
    "A quarter-wave plate for 633 nm is to be polished from quartz. A plate of the lowest order would be too thin to handle, so " +
    "the shop proposes 997.3 µm. Is that a quarter-wave plate, and how exact must the thickness be?",
  inputs: { crystal: "quartz", wavelength: 633, thickness: 997.3 },
  results: [["waves", 5], ["order", 1], "fraction", "qwpThickness"],
  steps(c) {
    const at650 = (crystalBirefringence("quartz", NaN)(650e-9) * (c.inputs.thickness as number) * 1e-6) / 650e-9;
    const perMicron = 360 * (c.out("waves") / (c.inputs.thickness as number));
    return [
      `Quartz has a birefringence of ${c.output("dn")} at 633 nm. Over 997.3 µm one polarization falls behind by ${c.output("waves", 4)}.`,
      `The ${c.output("order", 2)} whole waves have no effect. What remains is ${c.output("fraction")}, a quarter wave.`,
      `The thinnest quarter-wave plate would measure ${c.output("qwpThickness")}.`,
      `One micrometre of thickness is worth ${c.value(perMicron, "°")} of retardation, so the polish has to be right to a fraction of that.`,
      `At 650 nm the same plate gives ${c.value(at650, "waves", 4)}, no longer a quarter-wave plate.`,
    ];
  },
  check(c) {
    const quarters = (c.inputs.thickness as number) / c.out("qwpThickness");
    return {
      text:
        `The thickness is ${c.value(quarters, "", 4)} times that of the thinnest quarter-wave plate. An odd number acts as a quarter-wave ` +
        "plate; an even one would be a half-wave plate or none at all.",
      pass: Math.abs(quarters - 57) < 0.02 && 57 === 4 * Math.floor(c.out("waves")) + 1,
    };
  },
});
