import { c as C } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/cavity-dumped",
  title: "Pulses from a cavity-dumped laser with a 1.2 m cavity",
  scenario:
    "A Pockels cell dumps the whole circulating power of a 1.2 m laser cavity at 1 MHz, and each dump gives a " +
    "1 µJ pulse. How long are the pulses and how high is their peak power?",
  inputs: { repRate: 1, pulseEnergy: 1, cavityLength: 1.2 },
  results: ["roundTrip", "peakPower", "averagePower", "dutyCycle"],
  steps(c) {
    return [
      `The dump empties the cavity in one round trip, so the pulse lasts 2L/c = ${c.output("roundTrip")}, ` +
        "whatever the gain medium.",
      `1 µJ in that time is a peak power of ${c.value(c.out("peakPower") * 1e3, "W")}. At 1 MHz the average power is ` +
        `${c.output("averagePower")}, and the laser is on for ${c.output("dutyCycle")} of the time.`,
      `The dump rate could go up to c/2L = ${c.output("maxRate")}, but the cavity needs many round trips to build ` +
        "up again between dumps. At 1 MHz it has about 125, so each pulse keeps its full energy.",
    ];
  },
  check(c) {
    const tau = (2 * (c.inputs.cavityLength as number)) / C;
    const peak = ((c.inputs.pulseEnergy as number) * 1e-6) / tau;
    return {
      text: `2 × 1.2 m/c = ${c.value(tau * 1e9, "ns", 5)}, and 1 µJ/${c.value(tau * 1e9, "ns", 5)} = ${c.value(peak, "W", 4)}.`,
      pass: Math.abs((tau * 1e9) / c.out("roundTrip") - 1) < 1e-9 && Math.abs(peak / 1e3 / c.out("peakPower") - 1) < 1e-9,
    };
  },
});
