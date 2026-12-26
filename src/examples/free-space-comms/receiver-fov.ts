import { defineExample } from "../types";

export default defineExample({
  href: "/free-space-comms/receiver-fov",
  title: "Is a narrower field of view worth it?",
  scenario:
    "A 1550 nm link of 1 km ends at a 10 cm telescope with a PIN receiver. Bright, sunlit clouds stand behind the transmitter. " +
    "The receiver looks at a cone of 10 mrad half-angle through a 10 nm filter. Would a tighter field stop make the signal cleaner?",
  inputs: { wavelength: 1550, rxAperture: 0.1, fovHalfAngle: 10, scene: "sunlitCloud", filterBandwidth: 10, signalDbm: -35, gain: 1, bandwidth: 0.1, ampNoise: 2, dark: 1 },
  results: ["snrDb", "signalPower", "backgroundPower", "backgroundShare", "fovEqualNoise"],
  steps(c) {
    const best = 10 * Math.log10(1 / (1 - c.out("backgroundShare") / 100));
    return [
      `The clouds put ${c.value(c.out("backgroundPower") * 1e3, "nW")} on the detector, more than the signal of ${c.value(c.out("signalPower") * 1e3, "nW")}.`,
      `What counts is not that steady power but its noise. The shot noise of the background makes up only ${c.output("backgroundShare")} of the noise. The amplifier makes ${c.output("amplifierShare")}.`,
      `Removing the background completely would raise the ratio of ${c.output("snrDb")} by ${c.value(best, "dB", 2)}. A tighter stop gains almost nothing and makes pointing harder.`,
      `The background catches up with the amplifier at a half-angle of ${c.output("fovEqualNoise")}. With a quieter amplifier or an avalanche diode it would do so earlier.`,
    ];
  },
  check(c) {
    const share = (10 / c.out("fovEqualNoise")) ** 2;
    const ratio = c.out("backgroundShare") / c.out("amplifierShare");
    return {
      text:
        `The background grows with the square of the angle. From the angle of equal noise, the ratio of the two noise powers at 10 mrad is (10/${c.value(c.out("fovEqualNoise"), "")})² = ${c.value(share, "")}. ` +
        `The two shares give ${c.value(ratio, "")}.`,
      pass: Math.abs(share / ratio - 1) < 0.01,
    };
  },
});
