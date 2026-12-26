import { defineExample } from "../types";

export default defineExample({
  href: "/materials/radiation-damage",
  title: "Fibre through an accelerator tunnel",
  scenario:
    "A monitoring fibre runs 50 m through an accelerator tunnel and collects 100 Gy over its life. A test piece lost 0.002 dB/m after 1 Gy, " +
    "and its loss grew with the power 0.7 of the dose. The link can spare 3 dB. Does the fibre last?",
  inputs: { a1: 0.002, exponent: 0.7, dose: 100, length: 50000, lossBudget: 3 },
  results: ["attenuation", "loss", "transmission", "doseAtBudget"],
  steps(c) {
    return [
      `At 100 Gy the glass has darkened to ${c.output("attenuation")}. Over 50 m that is ${c.output("loss")}, within the 3 dB.`,
      `The budget is used up at ${c.output("doseAtBudget")}. The margin in dose is ${c.value(c.out("doseAtBudget") - 100, "%", 2)}, which is not much for a dose that is only estimated.`,
      `Because the exponent is below 1, damage slows down: the first 10 Gy cost ${c.value(0.1 * 10 ** 0.7, "dB")}, the last 10 Gy ${c.value(c.out("loss") - 0.1 * 90 ** 0.7, "dB", 2)}.`,
      "The test piece must have seen a similar dose rate and temperature. Glass recovers between exposures, so a quick test usually shows more loss than slow exposure over years.",
    ];
  },
  check(c) {
    const loss = 0.1 * 10 ** (0.7 * 2);
    return {
      text:
        `At 1 Gy the 50 m lose 0.1 dB. A hundredfold dose is two decades, and each decade multiplies the loss by 10^0.7 = ${c.value(10 ** 0.7, "")}. ` +
        `That gives ${c.value(loss, "dB")}.`,
      pass: Math.abs(loss / c.out("loss") - 1) < 1e-9 && Math.abs((100 / c.out("doseAtBudget")) ** 0.7 - loss / 3) < 1e-9,
    };
  },
});
