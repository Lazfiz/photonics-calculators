import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/optical-frequency-comb",
  title: "Which comb tooth is next to a 1560 nm laser?",
  scenario:
    "An erbium fibre comb repeats at 100 MHz, with an offset frequency of 35 MHz and 70 fs pulses. It is to measure the frequency of a laser near " +
    "1560 nm. For that, the number of the nearest tooth must be known.",
  inputs: { repRate: 100, fceo: 35, centerWavelength: 1560, pulseDuration: 70 },
  results: [["toothIndex", 7], ["toothFrequency", 7], "phaseSlip"],
  steps(c) {
    const nm = ((50e6 * (1560e-9) ** 2) / c0) * 1e9;
    return [
      `Tooth n sits at n·f_rep + f_ceo. The one nearest to 1560 nm has n = ${c.output("toothIndex", 7)} and lies at ${c.output("toothFrequency", 7)}.`,
      `Teeth are 100 MHz apart, so a wavemeter has to place the laser within 50 MHz, or ${c.value(nm * 1e3, "pm", 2)}, to name the right one.`,
      `The beat with that tooth then gives the laser's frequency as accurately as the two radio frequencies are known. An error in f_rep counts ${c.output("toothIndex", 2)} times.`,
      `From pulse to pulse the light wave slips by ${c.output("phaseSlip")} under the envelope. About ${c.value(c.out("teethInFwhm") / 1e3, "", 2)} thousand teeth share the power, so each one is weak.`,
    ];
  },
  check(c) {
    const n = Math.round((c0 / 1560e-9 - 35e6) / 100e6);
    const nu = n * 100e6 + 35e6;
    const cycles = 100 / 35;
    return {
      text:
        `Tooth ${c.value(n, "", 7)} lies ${c.value(Math.abs(c0 / 1560e-9 - nu) / 1e6, "MHz")} from 1560 nm exactly, less than half a spacing. The slip adds up to a full turn after ` +
        `f_rep/f_ceo = ${c.value(cycles, "")} pulses: ${c.value(cycles, "")} × ${c.output("phaseSlip")} = 2π.`,
      pass: n === c.out("toothIndex") && Math.abs(nu / 1e12 / c.out("toothFrequency") - 1) < 1e-12 && Math.abs((cycles * c.out("phaseSlip")) / (2 * Math.PI) - 1) < 1e-9,
    };
  },
});
