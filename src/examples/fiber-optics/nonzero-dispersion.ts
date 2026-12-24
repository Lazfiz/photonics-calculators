import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/nonzero-dispersion",
  title: "100 km of non-zero dispersion fibre",
  scenario:
    "A cable contains fibre with 4.2 ps/(nm·km) at 1550 nm and a slope of 0.085 ps/(nm²·km). It should carry channels with 100 GHz spacing over 100 km. " +
    "How does it compare with standard fibre, and is any channel near zero dispersion?",
  inputs: { dispAt1550: 4.2, dispSlope: 0.085, length: 100, channelSpacing: 100 },
  results: ["totalDispersion", "cBandMin", ["zeroWavelength", 4], "deltaBeta"],
  steps(c) {
    return [
      `The link collects ${c.output("totalDispersion")}. Standard fibre, with ${c.output("smfDispersion")}, would collect ${c.value(100 * c.out("smfDispersion"), "ps/nm")}.`,
      `The dispersion is zero at ${c.output("zeroWavelength", 4)}, outside the C band. Within the band it stays between ${c.output("cBandMin")} and ${c.output("cBandMax")}.`,
      `That rest is wanted. It puts neighbouring channels out of step by ${c.output("deltaBeta")}, so that four-wave mixing between them can't build up.`,
      "With coherent receivers the balance has changed: they remove dispersion in software, and the larger core of standard fibre is worth more. In the S band, near 1500 nm, this fibre would mix channels strongly.",
    ];
  },
  check(c) {
    const lambda = 1550e-9;
    const beat = ((2 * Math.PI * lambda ** 2 * 4.2e-6 * (100e9) ** 2) / c0) * 1000;
    const zero = 1550 - 4.2 / 0.085;
    return {
      text:
        `The dispersion falls by 0.085 per nanometre, so it reaches zero 4.2/0.085 = ${c.value(4.2 / 0.085, "nm")} below 1550 nm, at ${c.value(zero, "nm", 4)}. ` +
        `The mismatch 2πλ²DΔν²/c is ${c.value(beat, "rad/km")}. The slope, left out here, makes the difference of about 2 %.`,
      pass: Math.abs(zero - c.out("zeroWavelength")) < 0.1 && Math.abs(beat / c.out("deltaBeta") - 1) < 0.03,
    };
  },
});
