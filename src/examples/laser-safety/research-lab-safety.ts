import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/research-lab-safety",
  title: "20 mW at 1550 nm in a student lab",
  scenario:
    "A lab of 8 × 5 m gets a 1550 nm fibre laser with a collimator. It sends 20 mW in a 3 mm beam that spreads by 2 mrad. " +
    "The beam can't be seen. How far does the hazard reach, and is eyewear needed?",
  inputs: { power: 20, wavelength: 1550, beamDia: 3, divergence: 2, exposureTime: 10, labLength: 8, labWidth: 5 },
  results: ["nohd", "od", "diffuseDistance", "beamAtWall"],
  steps(c) {
    return [
      `The direct beam falls to the eye limit for 10 s after ${c.output("nohd")}. That is well inside the room, so the walls at the far end are beyond it. The area around the laser is not.`,
      `Within that distance eyewear is needed. Its optical density at 1550 nm must be at least ${c.value(c.out("od"), "", 2)}, and OD 1 is the next full step.`,
      `Light scattered from a white wall is above the limit only within ${c.value(c.out("diffuseDistance") * 1e3, "mm", 2)} of the spot.`,
      "The numbers hold for this output. A lens that focuses or narrows the beam, or a loose fibre connector, changes them. A beam stop at the end of the path keeps the beam on the table.",
    ];
  },
  check(c) {
    const allowed = 1000 * (Math.PI / 4) * 3.5e-3 ** 2 * 1e3;
    const D = 3.5 * Math.sqrt(2 / -Math.log(1 - allowed / 20));
    const r = Math.sqrt(D ** 2 - 3 ** 2) / 2;
    return {
      text:
        `The limit of 1000 W/m² over 3.5 mm lets ${c.value(allowed, "mW")} into the eye. A 20 mW beam stays below that once it is ${c.value(D, "mm")} wide. ` +
        `From 3 mm at 2 mrad it gets there after ${c.value(r, "m")}.`,
      pass: Math.abs(r / c.out("nohd") - 1) < 1e-3,
    };
  },
});
