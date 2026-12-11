import { c as C } from "../../physics/constants";
import { defineExample } from "../types";

/** Thickness of the scenario's window, mm. */
const WINDOW_MM = 10;

export default defineExample({
  href: "/materials/chromatic-dispersion",
  title: "Group delay dispersion of a fused silica window at 800 nm",
  scenario:
    "A 10 mm fused silica window sits in the beam of an 800 nm Ti:sapphire oscillator. Before adding chirped mirrors, " +
    "the user wants the window's group index and how much group delay dispersion it adds.",
  inputs: { material: "fusedSilica", wavelength: 800 },
  results: ["n", "groupIndex", "beta2", "dispersion"],
  steps(c) {
    return [
      `The Sellmeier equation gives n = ${c.output("n")}, and the group index n − λ dn/dλ = ${c.output("groupIndex")}: ` +
        "the pulse envelope travels slower than the phase.",
      `The group velocity dispersion is β₂ = ${c.output("beta2")}. It is positive: red light runs ahead of blue.`,
      `Through ${WINDOW_MM} mm the window adds β₂L = ${c.value(c.out("beta2") * WINDOW_MM, "fs²")} of group delay ` +
        "dispersion, which the chirped mirrors have to remove.",
      `Engineers in fibre work quote the same quantity as D = ${c.output("dispersion")}.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const beta2 = c.out("beta2") * 1e-30 / 1e-3; // s²/m
    const D = ((-2 * Math.PI * C * beta2) / (lambda * lambda)) * 1e6; // s/m² → ps/(nm·km)
    return {
      text:
        `D = −2πcβ₂/λ² = ${c.value(D, "ps/(nm·km)")}, the value above. Below the 1272 nm zero-dispersion wavelength ` +
        "fused silica has normal dispersion: β₂ > 0 and D < 0.",
      pass: Math.abs(D / c.out("dispersion") - 1) < 1e-6 && c.out("beta2") > 0 && c.out("dispersion") < 0,
    };
  },
});
