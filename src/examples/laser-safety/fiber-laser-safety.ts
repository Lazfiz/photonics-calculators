import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/fiber-laser-safety",
  title: "Open connector on a 100 mW telecom fibre",
  scenario:
    "An amplified telecom fibre carries 100 mW at 1550 nm. Someone unplugs the connector with the light still on. The mode field is 10.4 µm wide. " +
    "How close may the open end come to an unprotected eye?",
  inputs: { power: 100, wavelength: 1550, fiberCoreDia: 10.4 },
  results: ["divergence", "nohd", "peakIrradiance"],
  steps(c) {
    return [
      `Out of so small a spot the light spreads by ${c.output("divergence")}, about 11°.`,
      `At ${c.value(c.out("nohd") * 100, "cm")} it has thinned out to the limit for 10 s. Light at 1550 nm is absorbed at the front of the eye, which is why the distance is short.`,
      `At the fibre end itself the irradiance is ${c.output("peakIrradiance")}. Dust on a connector burns there, and the hazard to skin and eye is real.`,
      "The distance does not hold for a fibre microscope or a magnifier. They gather the spreading light again, and looking into a live fibre with one is the classic accident. " +
        "The light has to be switched off and locked before the connector is opened.",
    ];
  },
  check(c) {
    const angle = (2 * 1.55) / (Math.PI * 5.2);
    const w = (angle / 2) * c.out("nohd") * 1000;
    const through = 100 * (1 - Math.exp((-2 * 1.75 ** 2) / w ** 2));
    const limit = 1000 * Math.PI * 0.00175 ** 2 * 1000;
    return {
      text:
        `A mode of 5.2 µm radius spreads by 2λ/(πw₀) = ${c.value(angle * 1000, "mrad")}. At the distance found, ${c.value(through, "mW")} passes an opening of 3.5 mm. ` +
        `The limit of ICNIRP 2013 for 10 s is 1000 W/m², ${c.value(limit, "mW")} through that opening.`,
      pass: Math.abs(through / limit - 1) < 0.01 && Math.abs((angle * 1000) / c.out("divergence") - 1) < 0.01,
    };
  },
});
