import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/filamentation",
  title: "Femtosecond beam across the laboratory",
  scenario:
    "An 800 nm amplifier delivers 2 mJ pulses of 40 fs in a beam of 3 mm radius. The experiment stands 10 m away. " +
    "With a nonlinear index of 3 × 10⁻¹⁹ cm²/W for air, does the beam arrive undamaged?",
  inputs: { wavelength: 800, pulseEnergy: 2000, pulseDuration: 40, beamWaist: 3000, n2: 0.003, n0: 1.0003 },
  results: ["peakPower", "criticalPower", "powerRatio", "collapseDistance", "energyAtCritical"],
  steps(c) {
    return [
      `The pulses reach a peak power of ${c.value(c.out("peakPower") / 1e3, "GW")}. Self-focusing in air beats diffraction from ${c.value(c.out("criticalPower") / 1e3, "GW")} on.`,
      `At ${c.value(c.out("powerRatio"), "times")} the critical power the beam collapses after ${c.value(c.out("collapseDistance") / 1e3, "m")}, well before the experiment.`,
      `Less energy is no practical way out: the pulse would have to stay below ${c.output("energyAtCritical")}.`,
      `A wider beam is. The distance grows with the square of the radius, so 6 mm gives ${c.value((4 * c.out("collapseDistance")) / 1e3, "m")}. A vacuum tube also works, and so does sending stretched pulses and compressing them at the experiment.`,
    ];
  },
  check(c) {
    const zR = (Math.PI * 9e-6 * 1.0003) / 800e-9;
    const z = (0.367 * zR) / (Math.sqrt(c.out("powerRatio")) - 0.852);
    return {
      text:
        `Without focusing by its own power the beam would stay collimated over a Rayleigh range of ${c.value(zR, "m")}. ` +
        `Far above the critical power the collapse formula shortens to 0.367 z_R/(√(P/P_cr) − 0.852) = ${c.value(z, "m")}.`,
      pass: Math.abs((z * 1e3) / c.out("collapseDistance") - 1) < 0.01,
    };
  },
});
