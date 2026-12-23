import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/coating-stress",
  title: "How far a mirror coating bends its substrate",
  scenario:
    "A fused-silica mirror, 25 mm across and 6.35 mm thick, gets a 6 µm ion-beam-sputtered coating on one side. The coating is " +
    "under 400 MPa of compression. Does the surface stay flat enough for an interferometer?",
  inputs: { sigmaFilm: -400, dFilm: 6000, eSub: 73, nuSub: 0.17, tSub: 6.35, numLayers: 1 },
  results: ["curvatureN", "radiusN", "thicknessRatio"],
  steps(c) {
    const sag = (12.5e-3 ** 2 / (2 * c.out("radiusN"))) * 1e9;
    return [
      `Stoney's equation, κ = 6σt_f(1 − ν)/(E t_s²), gives ${c.output("curvatureN")}. The minus sign means the coated side ` +
        "bulges outwards.",
      `The surface becomes a sphere with a radius of ${c.output("radiusN")}.`,
      `Over 25 mm the sag is r²/2R = ${c.value(sag, "nm")}, about λ/${c.value(633 / sag, "", 1)} at 633 nm. A λ/10 mirror would no ` +
        "longer meet its specification.",
      "A substrate twice as thick bends four times less. The same coating on the back cancels most of the bend.",
    ];
  },
  check(c) {
    const sigma = Math.abs(c.inputs.sigmaFilm as number) * 1e6, film = (c.inputs.dFilm as number) * 1e-9;
    const t = (c.inputs.tSub as number) * 1e-3;
    const force = sigma * film;
    const moment = (force * t) / 2;
    const stiffness = ((c.inputs.eSub as number) * 1e9 * t ** 3) / (12 * (1 - (c.inputs.nuSub as number)));
    const kappa = moment / stiffness;
    return {
      text:
        `As a bent plate: the film pulls with σt_f = ${c.value(force, "N/m")} at half the thickness from the middle, a moment of ` +
        `${c.value(moment, "N")}. The plate's stiffness is ${c.value(stiffness, "N m")}. Their ratio is ${c.value(kappa, "1/m")}.`,
      pass: Math.abs(kappa / Math.abs(c.out("curvatureN")) - 1) < 1e-9 && c.out("thicknessRatio") < 5,
    };
  },
});
