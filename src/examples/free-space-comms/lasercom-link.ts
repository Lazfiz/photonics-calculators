import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/lasercom-link",
  title: "Downlink from a low orbit to a 40 cm telescope",
  scenario:
    "A small satellite sends 1 W at 1550 nm through an 8 cm telescope. The ground station has a 40 cm telescope and is 1200 km away " +
    "when the satellite is low in the sky. The receiver needs −35 dBm.",
  inputs: {
    txPower: 30, txAperture: 8, rxAperture: 40, wavelength: 1550, range: 1200, txEfficiency: 0.8, rxEfficiency: 0.7,
    pointingLoss: 3, atmosLoss: 3,
  },
  results: ["receivedPower", "spotRadius", "captured", "fspl"],
  steps(c) {
    return [
      `The antenna gains are ${c.output("txGain")} and ${c.output("rxGain")}, against a path loss of ${c.output("fspl")}.`,
      `At the ground the telescope catches ${c.output("captured")} of the beam. On the axis the light is as strong as in a Gaussian beam ` +
        `of ${c.output("spotRadius")} radius, the transmitter's losses included.`,
      `After optics, 3 dB for pointing and 3 dB for the air, ${c.output("receivedPower")} arrives. That is ` +
        `${c.value(c.out("receivedPower") + 35, "dB")} above the need.`,
      "The margin has to cover fading by turbulence and thin cloud. Thick cloud stops the link whatever the margin.",
    ];
  },
  check(c) {
    const area = (cm: number) => Math.PI * (cm / 200) ** 2;
    const spread = 1550e-9 * (c.inputs.range as number) * 1e3;
    const fraction = (area(c.inputs.txAperture as number) * area(c.inputs.rxAperture as number)) / spread ** 2;
    const dBm = 30 + 10 * Math.log10(fraction * 0.8 * 0.7) - 6;
    return {
      text:
        `Without decibels: A_t A_r/(λR)² = ${c.value(100 * fraction, "%")} of the light is caught. Times 0.56 for the optics and less 6 dB, 1 W ` +
        `becomes ${c.value(dBm, "dBm")}.`,
      pass: Math.abs(dBm - c.out("receivedPower")) < 0.01 && Math.abs((100 * fraction) / c.out("captured") - 1) < 0.01,
    };
  },
});
