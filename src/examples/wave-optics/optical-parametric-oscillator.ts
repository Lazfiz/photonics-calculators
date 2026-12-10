import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/optical-parametric-oscillator",
  title: "Walk-off in a 532 nm-pumped BBO OPO",
  scenario:
    "A pulsed 532 nm laser pumps a type-I BBO optical parametric oscillator tuned to an 800 nm signal. The pump has " +
    "20 kW peak power in a 200 µm radius, the crystal is 10 mm long, and the cavity loses 10 % per round trip. Before " +
    "buying a longer crystal, the user checks how much of this one works.",
  inputs: {
    pumpWavelength: 532, signalWavelength: 800, crystalLength: 10, dEff: 2.068, nPump: 1.6555, nSignal: 1.6604,
    nIdler: 1.64576, pumpPower: 20000, beamRadius: 200, walkOff: 3.114, cavityLoss: 10,
  },
  results: ["idlerWavelength", "apertureLength", "effectiveLength", "thresholdPower"],
  steps(c) {
    return [
      `Energy conservation, 1/λ_i = 1/λ_p − 1/λ_s, puts the idler at ${c.output("idlerWavelength")}.`,
      `The pump walks off the signal at ${c.input("walkOff")}, and the beams stop overlapping after the aperture length ` +
        `√π w/ρ = ${c.output("apertureLength")}. The ${c.input("crystalLength")} crystal acts like ` +
        `${c.output("effectiveLength")} of gain.`,
      `To make up the ${c.input("cavityLoss")} round-trip loss, the singly resonant oscillator needs ` +
        `${c.output("thresholdPower")} of pump, so the ${c.input("pumpPower")} pump is ${c.output("thresholdRatio")} times ` +
        "above threshold.",
      "This is the steady-state threshold. A pulsed pump also has to give the signal time to build up, so the real " +
        "threshold is higher.",
    ];
  },
  check(c) {
    const li = 1 / (1 / (c.inputs.pumpWavelength as number) - 1 / (c.inputs.signalWavelength as number));
    const rho = ((c.inputs.walkOff as number) * Math.PI) / 180;
    const la = (Math.sqrt(Math.PI) * (c.inputs.beamRadius as number) * 1e-3) / rho;
    return {
      text:
        `1/(1/532 − 1/800) nm = ${c.value(li, "nm")}, and √π × 0.2 mm/${c.value(rho, "rad", 3)} = ${c.value(la, "mm")}. ` +
        "The aperture length is shorter than the crystal, so a longer crystal would add little gain.",
      pass: Math.abs(li / c.out("idlerWavelength") - 1) < 1e-9 && Math.abs(la / c.out("apertureLength") - 1) < 1e-9 &&
        la < (c.inputs.crystalLength as number),
    };
  },
});
