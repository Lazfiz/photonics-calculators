import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/gain-temperature",
  title: "Rangefinder gain between 10 and 40 °C",
  scenario:
    "A rangefinder uses an InGaAs avalanche photodiode at a gain of 10, biased 4 V below its 50 V breakdown at 22 °C. The breakdown voltage rises by 0.14 V per degree. " +
    "The bias is fixed. What happens to the gain in the field?",
  inputs: { gainCurve: "miller", gainRef: 10, tempRef: 22, breakdownVoltage: 50, margin: 4, vbrCoeff: 0.14, tempMin: 10, tempMax: 40 },
  results: ["gainAtMin", "gainAtMax", "gainCoefficient", "breakdownTemp"],
  steps(c) {
    return [
      `At 10 °C the gain climbs to ${c.output("gainAtMin")}. At 40 °C it falls to ${c.output("gainAtMax")}. The echo changes by a factor of ${c.output("gainRatio")} with nothing else touched.`,
      `Near room temperature the drift is ${c.output("gainCoefficient")}.`,
      `Cold is the dangerous side: at ${c.output("breakdownTemp")} the breakdown voltage comes down to the bias, and the diode breaks down.`,
      "The usual cure is a bias that follows the temperature by the same 0.14 V per degree.",
    ];
  },
  check(c) {
    const n = c.out("millerExponent"), gain = (V: number, Vb: number) => 1 / (1 - (V / Vb) ** n);
    const low = 50 - 0.14 * 12, tracked = gain(46 - 0.14 * 12, low);
    return {
      text:
        `At 10 °C the breakdown voltage is ${c.value(low, "V", 4)}. Miller's formula 1/(1 − (46/${c.value(low, "", 4)})ⁿ) with n = ${c.value(n, "", 4)} gives ${c.value(gain(46, low), "")}. ` +
        `With a bias that follows the temperature the gain would be ${c.value(tracked, "")}, close to the wanted 10.`,
      pass: Math.abs(gain(46, low) / c.out("gainAtMin") - 1) < 1e-6 && Math.abs(tracked / 10 - 1) < 0.05,
    };
  },
});
