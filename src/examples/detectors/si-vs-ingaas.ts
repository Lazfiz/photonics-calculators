import { hc_eV_nm, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/si-vs-ingaas",
  title: "Which photodiode for a weak 1064 nm beam?",
  scenario:
    "A pick-off of a Nd:YAG laser leaves 10 nW at 1064 nm on a 1 mm² photodiode with a 1 MHz amplifier. A silicon diode is in the drawer. " +
    "Is it good enough, or does it take InGaAs?",
  inputs: { wavelength: 1064, powerDbm: -50 },
  results: ["siResponsivity", "ingaasResponsivity", "siSnr", "ingaasSnr"],
  steps(c) {
    return [
      `Silicon hardly absorbs at 1064 nm. Its quantum efficiency is ${c.output("siQe")}, against ${c.output("ingaasQe")} for InGaAs.`,
      `The currents are ${c.value(c.out("siResponsivity") * 10, "nA")} and ${c.value(c.out("ingaasResponsivity") * 10, "nA")}.`,
      `With the same amplifier noise the signal-to-noise ratios are ${c.output("siSnr")} and ${c.output("ingaasSnr")}. The silicon diode loses the signal in the noise.`,
      `The dark current of InGaAs is ${c.value(c.out("ingaasDark") / c.out("siDark"), "times", 2)} higher. At this bandwidth that does not matter, but in slow measurements it can.`,
    ];
  },
  check(c) {
    const r = (qe: number) => ((qe / 100) * 1064) / hc_eV_nm;
    const I = c.out("ingaasResponsivity") * 1e-8;
    const noise = Math.sqrt(1e-12 ** 2 * 1e6 + 2 * q * (I + c.out("ingaasDark")) * 1e6);
    return {
      text:
        `The responsivity follows from the quantum efficiency times 1064/1239.84: ${c.value(r(c.out("siQe")), "A/W")} and ${c.value(r(c.out("ingaasQe")), "A/W")}. ` +
        `The amplifier noise is 1 pA/√Hz × √1 MHz = 1 nA. With shot noise it is ${c.value(noise * 1e9, "nA", 4)}, so InGaAs reaches ${c.value(I / noise, "")}.`,
      pass: Math.abs(r(c.out("siQe")) / c.out("siResponsivity") - 1) < 1e-4 && Math.abs(r(c.out("ingaasQe")) / c.out("ingaasResponsivity") - 1) < 1e-4 && Math.abs(I / noise / c.out("ingaasSnr") - 1) < 1e-3,
    };
  },
});
