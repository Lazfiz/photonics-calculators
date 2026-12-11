import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/na-fnumber",
  title: "Does an f/1.4 lens out-resolve a 3.76 µm pixel?",
  scenario:
    "A machine-vision camera with 3.76 µm pixels uses a fast f/1.4 lens in green light (550 nm). Is the lens's " +
    "diffraction spot smaller than a pixel, so that the sensor limits the resolution?",
  inputs: { fNumber: 1.4, wavelength: 550 },
  results: ["na", "halfAngle", "airyDiameter"],
  steps(c) {
    return [
      `For a lens that obeys the sine condition, the image-side NA is 1/(2N) = ${c.output("na")}, a cone of ` +
        `${c.output("halfAngle")} half-angle.`,
      `The Airy disk, to its first dark ring, is 2.44 λN = ${c.output("airyDiameter")} across.`,
      "That is half a pixel: at full aperture the sensor, not diffraction, limits the resolution. Stopped down to about " +
        "f/2.8, the Airy disk would match the pixel.",
    ];
  },
  check(c) {
    const N = c.inputs.fNumber as number;
    const lambda = (c.inputs.wavelength as number) / 1000;
    const airy = 2.44 * lambda * N;
    return {
      text:
        `1/(2 × 1.4) = ${c.value(1 / (2 * N), "", 3)} and 2.44 × 0.55 µm × 1.4 = ${c.value(airy, "µm")}, ` +
        `${c.value(airy / 3.76, "", 2)} of a pixel. The pixel matches at N = 3.76/(2.44 × 0.55) = ${c.value(3.76 / (2.44 * lambda), "", 2)}.`,
      pass: Math.abs(1 / (2 * N) / c.out("na") - 1) < 1e-9 && Math.abs(airy / c.out("airyDiameter") - 1) < 1e-3 && airy < 3.76,
    };
  },
});
