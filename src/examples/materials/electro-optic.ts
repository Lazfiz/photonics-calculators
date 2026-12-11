import { defineExample } from "../types";

export default defineExample({
  href: "/materials/electro-optic",
  title: "Quarter-wave voltage of a KD*P Pockels cell Q-switch at 1064 nm",
  scenario:
    "A KD*P Pockels cell in longitudinal geometry Q-switches a 1064 nm Nd:YAG laser. The light passes it twice, so " +
    "holding off lasing needs a quarter-wave per pass. The driver is set to 3.0 kV.",
  inputs: { material: "kdp-d", wavelength: 1064, voltage: 3000, length: 20 },
  results: ["halfWaveRetardation", "retardation", "transmission"],
  steps(c) {
    return [
      `The longitudinal half-wave voltage λ/(2n³r₆₃) does not depend on the crystal's length or aperture: ` +
        `${c.output("halfWaveRetardation")} at ${c.input("wavelength")}.`,
      `At ${c.input("voltage")} the retardation is Γ = π V/V_π = ${c.output("retardation")} per pass, against the 0.5π ` +
        "a quarter-wave needs.",
      `Between crossed polarizers a single pass would pass sin²(Γ/2) = ${c.output("transmission")}. In double pass the ` +
        "two retardations add, so the cavity sees almost a half-wave and the polarizer rejects the light.",
    ];
  },
  check(c) {
    const gamma = (c.inputs.voltage as number) / c.out("halfWaveRetardation");
    const t = 100 * Math.sin((Math.PI * gamma) / 2) ** 2;
    return {
      text:
        `${c.input("voltage")}/${c.output("halfWaveRetardation")} = ${c.value(gamma, "π", 3)}, and sin²(Γ/2) = ` +
        `${c.value(t, "%")}. The quarter-wave voltage is V_π/2 = ${c.value(c.out("halfWaveRetardation") / 2, "V")}, so the ` +
        `driver is ${c.value(100 * Math.abs(1 - (2 * (c.inputs.voltage as number)) / c.out("halfWaveRetardation")), "%", 2)} short of it.`,
      pass: Math.abs(gamma / c.out("retardation") - 1) < 1e-9 && Math.abs(t / c.out("transmission") - 1) < 1e-9,
    };
  },
});
