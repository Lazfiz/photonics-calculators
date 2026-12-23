import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/capacitance",
  title: "Bias for a photodiode that has to pass 150 MHz",
  scenario:
    "A silicon photodiode has 60 pF without bias. It drives a 50 Ω input and has to follow a signal of 150 MHz. Is a bias of 10 V " +
    "enough?",
  inputs: { grading: "abrupt", zeroBiasCap: 60, builtInVoltage: 0.6, reverseBias: 10, loadResistance: 50, seriesResistance: 10 },
  results: ["capacitance", "rcBw", "rcTime"],
  steps(c) {
    const unbiased = 1e6 / (2 * Math.PI * 60 * 60);
    return [
      `The bias widens the depleted layer. The capacitance falls to C₀/√(1 + V/V_bi) = ${c.output("capacitance")}.`,
      `With 60 Ω in the circuit the bandwidth is 1/(2πRC) = ${c.output("rcBw")}, above the 150 MHz needed.`,
      `Without bias it would be ${c.value(unbiased, "MHz")}.`,
      "The capacitance stops falling once the whole wafer thickness is depleted. The data sheet shows where. The drift time of the " +
        "carriers also limits the speed and is not included.",
    ];
  },
  check(c) {
    const rise = Math.log(9) * c.out("rcTime");
    return {
      text:
        `An RC circuit rises from 10 to 90 % in RC ln 9 = ${c.value(rise, "ns")}. The rule of thumb 0.35/f gives ` +
        `${c.value(350 / c.out("rcBw"), "ns")} for this bandwidth.`,
      pass: Math.abs(rise / (350 / c.out("rcBw")) - 1) < 0.01 && c.out("rcBw") > 150,
    };
  },
});
