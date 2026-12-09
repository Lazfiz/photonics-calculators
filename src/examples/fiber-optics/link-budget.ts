import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/link-budget",
  title: "40 km single-mode link between two sites",
  scenario:
    "A 1550 nm transceiver pair (0 dBm out, −28 dBm sensitivity) will run over 40 km of installed single-mode cable. " +
    "The route has 12 fusion splices and 4 connectors. The design rule asks for 3 dB of margin for ageing and repairs.",
  inputs: {
    txPower: 0, rxSensitivity: -28, fiberLength: 40, fiberAttenuation: 0.25, spliceCount: 12, spliceLoss: 0.1,
    connectorCount: 4, connectorLoss: 0.5, margin: 3,
  },
  results: ["receivedPower", "excessMargin", "maxLength"],
  steps(c) {
    return [
      `Fibre: ${c.input("fiberLength")} × ${c.input("fiberAttenuation")} = ${c.output("fiberLoss")}.`,
      `Splices: 12 × ${c.input("spliceLoss")} = ${c.output("spliceLossTotal")}. ` +
        `Connectors: 4 × ${c.input("connectorLoss")} = ${c.output("connectorLossTotal")}.`,
      `The channel loses ${c.output("channelLoss")} in all, so ${c.output("receivedPower")} reaches the receiver.`,
      `That is ${c.output("availableMargin")} above the sensitivity; after the required ${c.input("margin")}, ` +
        `${c.output("excessMargin")} is left.`,
    ];
  },
  check(c) {
    const extraKm = c.out("excessMargin") / (c.inputs.fiberAttenuation as number);
    return {
      text:
        `The spare ${c.output("excessMargin")} buys ${c.output("excessMargin")} / ${c.input("fiberAttenuation")} = ` +
        `${c.value(extraKm, "km")} more fibre with the same splices and connectors: ` +
        `${c.input("fiberLength")} + ${c.value(extraKm, "km")} = ${c.output("maxLength")}, the maximum length.`,
      pass: Math.abs((c.inputs.fiberLength as number) + extraKm - c.out("maxLength")) < 1e-9,
    };
  },
});
