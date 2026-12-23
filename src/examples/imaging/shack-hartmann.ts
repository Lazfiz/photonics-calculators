import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/shack-hartmann",
  title: "Lenslet array for testing small lens modules",
  scenario:
    "A test bench measures the wavefront behind small lens modules at 633 nm. The beam is 4.5 mm wide. The sensor has lenslets 150 µm apart with 5.2 mm focal length, " +
    "in front of 5.5 µm pixels, and collects 5000 photons per lenslet. How much defocus can it read, and how little?",
  inputs: { wavelengthNm: 633, apertureDiameterMm: 4.5, lensletPitchUm: 150, lensletFocalMm: 5.2, photons: 5000, rmsWavefrontNm: 40 },
  results: [["lensletsFull", 3], "spotDiameter", "thetaMax", "defocusDiopters", "wavefrontNoise"],
  steps(c) {
    return [
      `${c.value(c.out("lensletsFull"), "lenslets")} lie fully inside the beam. Each focuses a spot ${c.output("spotDiameter")} wide, about 8 pixels.`,
      `A spot may move until its edge meets the border of its own cell: a wavefront slope of ${c.output("thetaMax")}.`,
      `At the edge of the beam that slope corresponds to ${c.output("defocusDiopters")} of defocus, the largest the sensor can read.`,
      `Photon noise moves each spot by ${c.output("centroidNoise")} rms, equal to ${c.output("wavefrontNoise")} of wavefront across one lenslet. Read noise and air currents come on top.`,
    ];
  },
  check(c) {
    const count = (Math.PI / 4) * (4500 / 150) ** 2;
    const slope = (75 - c.out("spotDiameter") / 2) / 5.2;
    const radius = 2.25e-3 / (slope * 1e-3);
    return {
      text:
        `The beam area divided by the area of one lenslet is ${c.value(count, "")}, between the ${c.value(c.out("lensletsFull"), "")} full lenslets and the ` +
        `${c.value(c.out("lensletsFull") + c.out("lensletsPartial"), "")} that catch any light. The largest slope at the beam edge fits a wavefront radius of ` +
        `${c.value(radius * 1e3, "mm")}, and 1/radius is ${c.value(1 / radius, "D")}.`,
      pass: count > c.out("lensletsFull") && count < c.out("lensletsFull") + c.out("lensletsPartial") && Math.abs(1 / radius / c.out("defocusDiopters") - 1) < 1e-3,
    };
  },
});
