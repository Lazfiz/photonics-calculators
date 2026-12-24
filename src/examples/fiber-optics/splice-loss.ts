import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/splice-loss",
  title: "Standard fibre spliced to a smaller-core fibre",
  scenario:
    "A fusion splicer joins standard fibre, 10.4 µm mode field at 1550 nm, to a bend-resistant fibre with 9.2 µm. It leaves a " +
    "0.8 µm offset and a 0.3° tilt. Which of the three effects matters most?",
  inputs: { lateralOffset: 0.8, angularMisalign: 0.3, coreDiam: 10.4, mfd2: 9.2, gap: 0, wavelength: 1550, fiberIndex: 1.447 },
  results: ["latLoss", "angLoss", "mismatchLoss", "totalLoss"],
  steps(c) {
    return [
      `Between two standard fibres the offset alone would cost ${c.output("latLoss")}. It grows with the square of offset over mode radius, so half the ` +
        "offset would cost a quarter of that.",
      `The tilt alone would cost ${c.output("angLoss")}.`,
      `The different mode fields cost ${c.output("mismatchLoss")}, which no alignment can remove.`,
      `Together the splice loses ${c.output("totalLoss")}, a little more than the sum, because the smaller mode is more sensitive to ` +
        "the offset. Better lateral alignment is where the gain is.",
    ];
  },
  check(c) {
    // The overlap of the two Gaussian fields, summed over a grid; the common tilt and offset direction is x.
    const w1 = (c.inputs.coreDiam as number) / 2, w2 = (c.inputs.mfd2 as number) / 2;
    const d = c.inputs.lateralOffset as number;
    const k = ((2 * Math.PI * (c.inputs.fiberIndex as number)) / 1.55) * Math.sin(((c.inputs.angularMisalign as number) * Math.PI) / 180);
    const step = 0.05;
    let re = 0, im = 0, y = 0;
    for (let x = -40; x <= 40; x += step) {
      const field = Math.exp(-((x / w1) ** 2) - ((x - d) / w2) ** 2) * step;
      re += field * Math.cos(k * x);
      im += field * Math.sin(k * x);
      y += Math.exp(-((x / w1) ** 2) - (x / w2) ** 2) * step;
    }
    const norm = (Math.PI / 2) * w1 * w2;
    const loss = -10 * Math.log10(((re * re + im * im) * y * y) / (norm * norm));
    return {
      text:
        "Summing the overlap of the two Gaussian fields numerically on a 0.05 µm grid, with offset and tilt in the same direction, " +
        `gives ${c.value(loss, "dB")}.`,
      pass: Math.abs(loss - c.out("totalLoss")) < 1e-3,
    };
  },
});
