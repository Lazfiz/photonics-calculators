import { c as c0 } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/slow-light",
  title: "A delay line of twelve coupled ring resonators",
  scenario:
    "Light at 1551 nm passes twelve coupled rings of 60 µm radius, 1.44 mm in all. Poon et al. (Opt. Lett. 31, 456, 2006) measured it 22.9 times " +
    "slower than in vacuum, over a band of 0.13 nm. How long is the delay, and how many bits fit in?",
  inputs: { model: "index", nGroup: 22.9, nBase: 1.5, wavelength: 1551.16, bandwidth: 0.13, structureLength: 1.44 },
  results: ["groupDelay", "signalBandwidth", "delayBandwidth"],
  steps(c) {
    const straight = (c.out("groupDelay") * 1e-9 * c0) / 1.5;
    return [
      `The light moves at c/n_g = ${c.output("groupVelocity")} and needs ${c.value(c.out("groupDelay") * 1e3, "ps")} for the 1.44 mm.`,
      `A plain waveguide of index 1.5 would have to be ${c.value(straight * 1e3, "mm")} long for the same delay.`,
      `The slow band is ${c.output("signalBandwidth")} wide. Delay times bandwidth is ${c.output("delayBandwidth", 2)}: the device holds fewer than two bits.`,
      "More rings add delay at the same bandwidth. Slowing the light further narrows the band, so the number of stored bits hardly grows.",
    ];
  },
  check(c) {
    const rings = 12 * 2 * 0.06;
    const fast = (22.9 * rings * 1e-3) / c0, slow = (29.2 * rings * 1e-3) / c0;
    return {
      text:
        `The paper prints 110 ps for a slowing of 22.9 and 140 ps for 29.2. Twelve ring diameters of 120 µm give ${c.value(fast * 1e12, "ps")} and ` +
        `${c.value(slow * 1e12, "ps")}.`,
      pass: Math.abs(c.out("groupDelay") * 1e3 - 110) < 0.5 && Math.abs(fast * 1e9 / c.out("groupDelay") - 1) < 1e-6 && Math.abs(slow * 1e12 - 140) < 0.5,
    };
  },
});
