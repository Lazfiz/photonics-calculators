import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/spectral-unmixing",
  title: "Separating EGFP from mVenus",
  scenario:
    "A cell carries EGFP, mVenus and mCherry. The spectra of the first two overlap strongly. A spectral detector splits 480 to 720 nm into 32 bands and collects 5000 photons per pixel, " +
    "60 % from EGFP, 30 % from mVenus and 10 % from mCherry. How well can the shares be told apart?",
  inputs: { dye1: "EGFP", dye2: "mVenus", dye3: "mCherry", abundance1: 0.6, abundance2: 0.3, abundance3: 0.1, photons: 5000 },
  results: ["sigma1", "sigma2", "sigma3", "kappa"],
  steps(c) {
    return [
      `The share of EGFP is known to ±${c.output("sigma1")}, that of mVenus to ±${c.output("sigma2")}. These are percentage points of the total.`,
      `Relative to its own share, mVenus is known to ${c.output("relError2")}.`,
      `mCherry glows farther in the red, so its error is only ${c.output("sigma3")}. Relative to its small share that is ${c.output("relError3")}.`,
      `The condition number of ${c.output("kappa")} is low: the three spectra can be separated. The rest is a matter of photons, and four times as many halve the errors. The reference spectra must come from the same microscope, or a systematic error is added.`,
    ];
  },
  check(c) {
    const floor = (x: number) => 100 * Math.sqrt((x * (1 - x)) / 5000);
    return {
      text:
        `If the spectra did not overlap at all, counting noise alone would leave √(p(1 − p)/5000) for a share p: ${c.value(floor(0.6), "%")}, ${c.value(floor(0.3), "%")} and ${c.value(floor(0.1), "%")}. ` +
        `The calculated errors must be larger. They are ${c.value(c.out("sigma1") / floor(0.6), "")}, ${c.value(c.out("sigma2") / floor(0.3), "")} and ${c.value(c.out("sigma3") / floor(0.1), "")} times as large, most for the pair that overlaps.`,
      pass:
        c.out("sigma1") > floor(0.6) && c.out("sigma3") > floor(0.1) && c.out("sigma2") / floor(0.3) > c.out("sigma3") / floor(0.1) &&
        c.out("sigma3") / floor(0.1) < 1.6 && c.out("sigma2") / floor(0.3) < 3,
    };
  },
});
