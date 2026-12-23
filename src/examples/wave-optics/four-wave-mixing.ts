import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/four-wave-mixing",
  title: "Copying a channel from 1565 nm to 1535 nm",
  scenario:
    "A strong pump of 500 mW at 1550 nm and a weak channel of 0.01 mW at 1565 nm travel through 500 m of highly nonlinear fibre. The dispersion at the pump is close to zero. " +
    "Which wavelength does the copy get, and how strong is it?",
  inputs: { wavelengthSignal: 1565, pumpPower: 500 },
  results: [["idlerWavelength", 5], "idlerPower", "signalGain", "peakWavelengthShift"],
  steps(c) {
    return [
      `Two pump photons turn into one at 1565 nm and one at ${c.output("idlerWavelength", 5)}, the copy.`,
      `The channel itself grows ${c.output("signalGain")} times, or ${c.value(10 * Math.log10(c.out("signalGain")), "dB")}. The copy comes out at ${c.output("idlerPower")}, almost as strong.`,
      `The gain is largest ${c.output("peakWavelengthShift")} from the pump, where the small dispersion just cancels the phase shift of the pump. The channel sits close to that point.`,
      `Only ${c.output("pumpConverted")} of the pump is used. The fibre loss is left out here, and pump and signal must share the same polarization.`,
    ];
  },
  check(c) {
    const idler = 1 / (2 / 1550 - 1 / 1565);
    const power = (1565 / idler) * (c.out("signalGain") - 1) * 0.01;
    const g = c.out("gainCoefficient");
    const gain = 1 + ((c.out("nonlinearCoefficient") * 0.5) / g) ** 2 * Math.sinh(g * 0.5) ** 2;
    return {
      text:
        `Energy conservation, 2/1550 − 1/1565, gives ${c.value(idler, "nm", 5)}. Every photon added to the channel comes with one in the copy, which makes ${c.value(power, "mW")}. ` +
        `The formula 1 + (γP/g)² sinh²(gL) gives a gain of ${c.value(gain, "")}.`,
      pass: Math.abs(idler / c.out("idlerWavelength") - 1) < 1e-5 && Math.abs(power / c.out("idlerPower") - 1) < 1e-3 && Math.abs(gain / c.out("signalGain") - 1) < 1e-3,
    };
  },
});
