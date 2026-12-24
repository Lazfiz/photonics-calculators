import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/computer-generated-holography",
  title: "Steering laser spots with a phase modulator",
  scenario:
    "A liquid-crystal modulator with 1272 × 1024 pixels of 12.5 µm shapes a 1064 nm laser beam. A 200 mm lens behind it forms a pattern of spots. " +
    "How fine are they, and over which field can they be moved?",
  inputs: { wavelengthNm: 1064, pixelPitchUm: 12.5, slmWidth: 1272, slmHeight: 1024, reconstructionDistMm: 200 },
  results: ["replayField", "spotX", "spotY", "maxAngle", "edgeEnvelope"],
  steps(c) {
    return [
      `The modulator is ${c.output("apertureX")} by ${c.output("apertureY")} large. A beam that fills it makes spots of ${c.output("spotX")} by ${c.output("spotY")}.`,
      `The finest pattern has a period of two pixels and deflects by ${c.output("maxAngle")}. That gives a field of ${c.output("replayField")}.`,
      `Spots at the edge are weaker, at ${c.output("edgeEnvelope")} of the brightness in the centre. The program has to give them more light from the start.`,
      "Some light always stays undeflected in the middle, because the gaps between the pixels do not modulate. The work area is usually placed beside it.",
    ];
  },
  check(c) {
    const field = (1.064 * 200) / 12.5;
    const x = (Math.PI / 2) * Math.sqrt(0.9);
    return {
      text:
        `λf/Δx is ${c.value(field, "mm")}, and divided by the spot size it holds ${c.value((1000 * field) / c.out("spotX"), "spots", 4)} side by side: as many as pixels, no more. ` +
        `A pixel that covers √0.9 of the pitch dims the edge to (sin x/x)² = ${c.value((Math.sin(x) / x) ** 2, "")}.`,
      pass: Math.abs(field / c.out("replayField") - 1) < 1e-3 && Math.abs((1000 * field) / c.out("spotX") - 1272) < 1 && Math.abs((Math.sin(x) / x) ** 2 / c.out("edgeEnvelope") - 1) < 1e-3,
    };
  },
});
