import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/ultrafast-laser-safety",
  title: "Eyewear for a 1 W femtosecond oscillator",
  scenario:
    "An ytterbium oscillator emits 20 nJ pulses of 200 fs at 1030 nm and 50 MHz, 1 W on average, in a 2 mm beam. The beam is " +
    "invisible, so the exposure is taken as 10 s.",
  inputs: { pulseEnergy: 0.02, repRate: 50, pulseWidth: 200, wavelength: 1030, beamDia: 2, divergence: 0.8, exposureTime: 10 },
  results: ["pulseOverMax", "od", "nohd", "peakPower"],
  steps(c) {
    const perPulse = c.out("maxPulseEnergy") * 1e6;
    return [
      `A single 20 nJ pulse is within the single-pulse limit: on that rule alone the optical density would come out as ` +
        `${c.output("odSingleRule")}.`,
      `In 10 s there are ${c.value((c.inputs.repRate as number) * 1e6 * (c.inputs.exposureTime as number), "pulses", 2)}, and the limit on average power is the strictest. It allows ${c.value(perPulse, "pJ")} per pulse.`,
      `The beam is ${c.output("pulseOverMax")} times over it, so the eyewear needs an optical density of at least ` +
        `${c.output("od")} at 1030 nm, before any safety factor. The hazard reaches ${c.output("nohd")}.`,
      `The density says nothing about how the filter behaves at ${c.value(c.out("peakPower") / 1000, "kW")} of peak power; the ` +
        "maker has to state that for femtosecond pulses. Harmonics, white light and viewing optics are not covered either.",
    ];
  },
  check(c) {
    const CA = 10 ** (0.002 * ((c.inputs.wavelength as number) - 700));
    const limit = 10 * CA;
    const allowed = limit * Math.PI * 3.5e-3 ** 2 * 1e3;
    return {
      text:
        `Treated as a steady 1030 nm beam, ICNIRP 2013 allows 10 C_A = ${c.value(limit, "W/m²")} from 10 s on, ${c.value(allowed, "mW")} through ` +
        `a 7 mm pupil. ${c.value(c.out("averagePower"), "mW", 4)} is ${c.value(c.out("averagePower") / allowed, "times")} that.`,
      pass: Math.abs(c.out("averagePower") / allowed / c.out("pulseOverMax") - 1) < 0.01 && c.out("bindingRule") === 2 && c.out("odSingleRule") === 0,
    };
  },
});
