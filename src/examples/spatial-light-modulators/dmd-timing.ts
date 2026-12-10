import { defineExample } from "../types";

export default defineExample({
  href: "/spatial-light-modulators/dmd-timing",
  title: "8-bit fringe patterns from a DLP6500 for a 3D scanner",
  scenario:
    "A structured-light 3D scanner projects 8-bit sinusoidal fringes from a DLP6500 on a DLPC900 controller. The camera " +
    "has to capture whole patterns, so the user needs the fastest 8-bit pattern rate and the length of each bit plane.",
  inputs: { dmd: "DLP6500", bits: 8, exposure: 4046, dark: 0, grey: 128 },
  results: ["patternRate", "lsb", "msb", "onTime"],
  steps(c) {
    return [
      `TI's table for the DLPC900 sets the shortest 8-bit pattern at ${c.output("tiMinPattern")}. With the exposure at ` +
        `that value and no dark time, patterns run at ${c.output("patternRate")}.`,
      "The controller shows an 8-bit pattern as 8 binary bit planes, weighted 1, 2, 4 … 128. The shortest lasts " +
        `exposure/(2⁸ − 1) = ${c.output("lsb")}, the longest 128 times that: ${c.output("msb")}.`,
      `A pixel at grey level ${c.input("grey")} is on for ${c.input("grey")} × LSB = ${c.output("onTime")}, ` +
        `${c.output("onFraction")} of the pattern.`,
      "A camera exposure that covers only part of the pattern period sees only some of the bit planes, which distorts " +
        "the fringe profile. The camera should be triggered by the DMD and expose for whole periods.",
    ];
  },
  check(c) {
    const lsb = c.out("lsb");
    const planes = Array.from({ length: 8 }, (_, i) => 2 ** i * lsb).reduce((a, b) => a + b, 0);
    return {
      text:
        `The eight bit planes add up to (1 + 2 + … + 128) × ${c.output("lsb")} = ${c.value(planes, "µs")}, the whole ` +
        `exposure, and 1/${c.value(planes, "µs")} = ${c.output("patternRate")}.`,
      pass: Math.abs(planes / (c.inputs.exposure as number) - 1) < 1e-9 &&
        Math.abs((planes * 1e-6 * c.out("patternRate")) - 1) < 1e-9 && Math.abs(c.out("msb") / lsb - 128) < 1e-9,
    };
  },
});
