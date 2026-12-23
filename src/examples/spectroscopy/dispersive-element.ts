import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/dispersive-element",
  title: "Fitting 450 to 750 nm on a 25 mm sensor",
  scenario:
    "A compact spectrometer uses a 300 lines/mm grating at 10° incidence and a 200 mm camera lens. The visible band from " +
    "450 to 750 nm has to fit on a sensor 25 mm wide.",
  inputs: {
    grooveDensity: 300, order: 1, incidentAngle: 10, wavelengthMin: 450, wavelengthMax: 750, blazeWavelength: 500, focalLength: 200,
  },
  results: ["reciprocalDispersion", "betaCentre", "blazeAngle", "efficiency"],
  steps(c) {
    return [
      `The grooves are ${c.output("grooveSpacing")} apart. At 600 nm the first order leaves at ${c.output("betaCentre")}, almost ` +
        "along the grating normal.",
      `The lens spreads the spectrum at ${c.output("reciprocalDispersion")}, so 300 nm covers ` +
        `${c.value(300 / c.out("reciprocalDispersion"), "mm")}. It fits, with room to align.`,
      `A 500 nm blaze means a groove angle of ${c.output("blazeAngle")}. The scalar estimate of the efficiency at 600 nm is ` +
        `${c.output("efficiency")}.`,
      `Each illuminated millimetre adds ${c.output("resolvingPowerPerMm")} to the resolving power: a 10 mm beam could separate ` +
        `${c.value(600 / (10 * c.out("resolvingPowerPerMm")), "nm")} at 600 nm.`,
    ];
  },
  check(c) {
    const d = 1e6 / (c.inputs.grooveDensity as number);
    const beta = (nm: number) => Math.asin(nm / d - Math.sin((10 * Math.PI) / 180));
    const x = (nm: number) => (c.inputs.focalLength as number) * Math.tan(beta(nm) - beta(600));
    const width = x(750) - x(450);
    return {
      text:
        `The grating equation at the two ends gives ${c.value((beta(450) * 180) / Math.PI, "°")} and ` +
        `${c.value((beta(750) * 180) / Math.PI, "°")}, which the lens puts ${c.value(width, "mm")} apart on the sensor.`,
      pass: Math.abs(width / (300 / c.out("reciprocalDispersion")) - 1) < 0.01 && width < 25,
    };
  },
});
