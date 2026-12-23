import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/polarization-controller",
  title: "Three-paddle controller at 1550 nm",
  scenario:
    "A paddle controller has three spools of 56 mm diameter for standard 125 µm fibre. For 1550 nm the paddles are wound with 3, 6 and 3 loops. " +
    "Do they act as quarter-, half- and quarter-wave plates?",
  inputs: { loopDiameter: 56, loops1: 3, loops2: 6, loops3: 3 },
  results: ["perLoop", "retardance1", "retardance2", "dQuarter"],
  steps(c) {
    return [
      `Bending squeezes the fibre and makes it birefringent by ${c.output("bendBirefringence")}. Each loop then delays one polarization by ${c.output("perLoop")}.`,
      `Three loops give ${c.output("retardance1")} and six give ${c.output("retardance2")}, about 10 % short of a quarter and a half wave.`,
      `Exact plates would need spools of ${c.output("dQuarter")}. Loops come in whole numbers, so a fixed spool only gets close.`,
      "That is usually good enough, because the paddles are turned until the power behind a polarizer peaks. At 1310 nm the same loops come out nearer to the target.",
    ];
  },
  check(c) {
    const at1310 = (c.out("retardance1") * 1550) / 1310;
    const fromDiameter = (0.25 * c.out("dQuarter")) / 56;
    return {
      text:
        `The delay of a set of loops goes as 1/D: a quarter wave at ${c.output("dQuarter")} becomes ${c.value(fromDiameter, "waves")} at 56 mm. ` +
        `It also goes as 1/λ, which makes ${c.value(at1310, "waves")} at 1310 nm.`,
      pass: Math.abs(fromDiameter / c.out("retardance1") - 1) < 1e-6 && Math.abs(at1310 - 0.25) < Math.abs(c.out("retardance1") - 0.25),
    };
  },
});
