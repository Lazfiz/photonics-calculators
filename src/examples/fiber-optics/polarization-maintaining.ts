import { defineExample } from "../types";

export default defineExample({
  href: "/fiber-optics/polarization-maintaining",
  title: "Extinction ratio after 500 m of PM fibre",
  scenario:
    "A sensor needs light with a polarization extinction ratio of at least 20 dB at the far end of 500 m of polarization-maintaining " +
    "fibre. The connector launches 25 dB, and the coiled fibre has an h-parameter of 10⁻⁵ per metre.",
  inputs: { birefringence: 3.5, hParameter: 0.00001, wavelength: 1550, fiberLength: 500, extinctionRatio: 25, targetPER: 20 },
  results: ["outputPER", "fibreCrosstalk", "lengthToTarget", "beatLength"],
  steps(c) {
    return [
      `The two axes run out of step every ${c.output("beatLength")}. Only bends and pressure points of about that length couple light between them.`,
      `With a perfect launch the fibre alone would leave ${c.output("fibreCrosstalk")} in the wrong axis.`,
      `The launch adds its own share, so the output ratio is ${c.output("outputPER")}. It meets the 20 dB with ` +
        `${c.value(c.out("outputPER") - 20, "dB", 2)} to spare.`,
      `The limit is reached at ${c.output("lengthToTarget")}. For more margin, improve both the connector angle and the winding: each now adds a similar share.`,
    ];
  },
  check(c) {
    const launch = 10 ** -2.5, fibre = 1e-5 * 500;
    const per = -10 * Math.log10(launch + fibre);
    return {
      text:
        `Small leaks add up. The launch puts ${c.value(launch, "")} in the wrong axis and the fibre h·L = ${c.value(fibre, "")}. ` +
        `Their sum is ${c.value(per, "dB")} below the wanted axis.`,
      pass: Math.abs(per - c.out("outputPER")) < 0.06 && c.out("outputPER") > 20,
    };
  },
});
