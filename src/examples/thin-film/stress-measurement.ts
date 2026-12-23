import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/stress-measurement",
  title: "Oxide film stress from the bow of a silicon wafer",
  scenario:
    "A silicon wafer 0.525 mm thick gets 500 nm of silicon oxide at 300 °C. Over a radius of 40 mm the bow goes from +2 µm before to −13 µm after, " +
    "so the coated side is now domed. What stress is in the film?",
  inputs: {
    radius: 40, substrateThickness: 0.525, youngsModulus: 130, poissonRatio: 0.28, alphaSub: 2.6, thickness: 500, filmModulus: 70, filmPoisson: 0.17,
    alphaFilm: 0.5, deflectionBeforeUm: 2, deflectionUm: -13, depositionTemp: 300, temperature: 20,
  },
  results: ["stress", "thermal", "intrinsic", "deltaKappa"],
  steps(c) {
    return [
      `The bow changed by 15 µm, a change in curvature of ${c.output("deltaKappa")}, or a radius of ${c.value(1 / Math.abs(c.out("deltaKappa")), "m")}.`,
      `Stoney's equation turns that into a film stress of ${c.output("stress")}. The minus sign means compression: the film wants to be larger than the wafer lets it.`,
      `Silicon shrinks more than oxide on cooling to 20 °C, which accounts for ${c.output("thermal")}. The remaining ${c.output("intrinsic")} was built in during growth.`,
      "Lowering the deposition temperature would therefore change little. The growth conditions are what to adjust, for example the ion energy or the gas mixture.",
    ];
  },
  check(c) {
    const kappa = (2 * 15e-6) / 0.04 ** 2;
    const Es = 130e9 / (1 - 0.28);
    const stiffness = (Es * 0.525e-3 ** 3) / 12;
    const force = (stiffness * kappa) / (0.525e-3 / 2);
    return {
      text:
        `As a balance of torques: bending the wafer to a curvature of 2h/a² takes ${c.value(stiffness * kappa * 1e3, "mN·m")} per metre. The film acts half a wafer thickness off centre, so it ` +
        `pushes with ${c.value(force, "N/m")}, and over 500 nm that is ${c.value(force / 500e-9 / 1e6, "MPa")}.`,
      pass: Math.abs(force / 500e-9 / 1e6 / -c.out("stress") - 1) < 1e-4 && Math.abs(c.out("thermal")) < Math.abs(c.out("intrinsic")),
    };
  },
});
