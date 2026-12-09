import { multipleWavelengthExposure } from "../../physics/laser-safety/multiple-wavelength";
import { defineExample } from "../types";

const LINES = [450, 520, 638];

export default defineExample({
  href: "/laser-safety/multiple-wavelength",
  title: "Three 0.4 mW lines of an RGB laser module",
  scenario:
    "An RGB module for a small projector combines 450, 520 and 638 nm diodes at 0.4 mW each into one 1 mm beam. Each " +
    "line alone is under the 1 mW limit for a visible beam with a blink reflex. Together they reach the retina at once.",
  inputs: { wavelengths: "450, 520, 638", powers: "0.4, 0.4, 0.4", beamDia: 1, exposure: 0.25 },
  results: ["retina", "anteriorEye", "ratio"],
  steps(c) {
    return [
      `For each line the page takes its share of the ICNIRP limit at its own wavelength for ${c.input("exposure")}: ` +
        "the power over the largest power the limit allows.",
      "Lines that harm the same part of the eye add. All three are visible and focus on the retina, so their shares " +
        `sum to ${c.output("retina")} there.`,
      `None of them has a limit at the cornea or lens at these wavelengths, so the anterior eye sum is ${c.output("anteriorEye")}.`,
      `A sum above 1 exceeds the limit: every line has to be reduced by a factor of at least ${c.output("ratio")}, to about ` +
        `${c.value(0.4 / c.out("ratio"), "mW")} each.`,
    ];
  },
  check(c) {
    const beam = (c.inputs.beamDia as number) * 1e-3;
    const t = c.inputs.exposure as number;
    const shares = LINES.map((nm) => multipleWavelengthExposure([{ lambda: nm * 1e-9, P: 0.4e-3 }], beam, t).sites.retina);
    const sum = shares.reduce((a, b) => a + b, 0);
    return {
      text:
        `Run one at a time, the lines use ${shares.map((s) => c.value(s, "", 2)).join(", ")} of the retinal limit: each is ` +
        `safe alone. Their sum, ${c.value(sum, "")}, is the combined figure above.`,
      pass: shares.every((s) => s < 1) && Math.abs(sum / c.out("retina") - 1) < 1e-9 && c.out("retina") > 1,
    };
  },
});
