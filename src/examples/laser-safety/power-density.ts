import { defineExample } from "../types";

export default defineExample({
  href: "/laser-safety/power-density",
  title: "Can a cemented cube take a 10 W beam",
  scenario:
    "A 10 W continuous beam, 2 mm across at 1/e², is to pass through a cemented beamsplitter cube. The data sheet of the cube " +
    "allows 500 W/cm². Which irradiance has to be compared with that?",
  inputs: { profile: "gaussian", power: 10, diameter: 2 },
  results: ["peakIrradiance", "avgIrradiance", "area"],
  steps(c) {
    return [
      `The beam covers π(d/2)² = ${c.output("area")}.`,
      `Averaged over that disc the irradiance is ${c.output("avgIrradiance")}, which is under the limit of the cube.`,
      `A Gaussian beam peaks at twice the average, 2P/(πw²) = ${c.output("peakIrradiance")}. That is over it.`,
      `The peak drops to 500 W/cm² for a beam ${c.value(2 * Math.sqrt(c.out("peakIrradiance") / 500), "mm")} across. Some margin on ` +
        "top is wise.",
      "This concerns the optic only. Whether the beam is hazardous to eyes or skin is a separate calculation with other limits.",
    ];
  },
  check(c) {
    // Power through a small disc in the middle of a Gaussian beam: P(1 − exp(−2r²/w²)).
    const r = 0.05, w = (c.inputs.diameter as number) / 2;
    const inside = (c.inputs.power as number) * (1 - Math.exp((-2 * r * r) / (w * w)));
    const local = inside / (Math.PI * (r / 10) ** 2);
    return {
      text:
        `The central disc of 0.1 mm diameter carries ${c.value(inside * 1000, "mW")} on ${c.value(Math.PI * (r / 10) ** 2 * 1e6, "× 10⁻⁶ cm²")}, ` +
        `or ${c.value(local, "W/cm²")}: the peak, not the average.`,
      pass: Math.abs(local / c.out("peakIrradiance") - 1) < 0.005 && c.out("avgIrradiance") < 500 && c.out("peakIrradiance") > 500,
    };
  },
});
