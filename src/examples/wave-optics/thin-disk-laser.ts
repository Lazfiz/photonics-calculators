import { defineExample } from "../types";

export default defineExample({
  href: "/wave-optics/thin-disk-laser",
  title: "A 190 W thin-disk laser",
  scenario:
    "A Yb:YAG disk, 0.2 mm thick, is pumped with 500 W at 940 nm on a spot of 5 mm. The pump light crosses the disk 24 times. The output coupler passes 3 %. " +
    "How much power comes out at 1030 nm, and how hot does the disk get?",
  inputs: { pump: 500, pumpSpotDiameter: 5, numPasses: 24, R_oc: 0.97 },
  results: ["outputPower", "thresholdPump", "pumpAbsorbed", "temperatureRise"],
  steps(c) {
    return [
      `One pass through 0.2 mm absorbs little, but 24 passes take up ${c.output("pumpAbsorbed")} of the pump light.`,
      `The threshold is ${c.output("thresholdPump")}. It is high because Yb:YAG absorbs its own laser light until ${c.output("transparencyInversion")} of the ions are excited. Light emitted along the disk is amplified across the pump spot and raises the threshold ${c.output("aseFactor")} times.`,
      `The output is ${c.output("outputPower")}, with a slope of ${c.output("slopeEfficiency")}. This counts ${c.input("overlap")} of the pump light, the share that the laser beam collects in measured disks.`,
      `The front of the disk is ${c.output("temperatureRise")} warmer than its cooled back. The heat flows along the beam, so the lens it makes is weak. For more power the pump spot is made larger at the same intensity, and this rise stays the same, but more light is then lost along the disk.`,
    ];
  },
  check(c) {
    const loss = -Math.log(0.97) - Math.log(0.99);
    const slope = (80 * (940 / 1030) * (-Math.log(0.97) / loss) * c.out("pumpAbsorbed")) / 100;
    const heat = (0.087 * 500 * (c.out("pumpAbsorbed") / 100)) / (Math.PI * 2.5e-3 ** 2);
    const rise = (heat * 0.2e-3) / (2 * 6.3);
    return {
      text:
        `The slope is the collected share, 80 %, × 940/1030 × the useful share of the loss (${c.value(-Math.log(0.97) / loss, "")}) × the absorbed share, ${c.value(slope, "%")}. ` +
        `The 8.7 % of the pump that turns to heat are ${c.value(heat / 1e4, "W/cm²")} through the disk. Half the thickness counts on average, and with 6.3 W/(m K) this gives ${c.value(rise, "K")}.`,
      pass: Math.abs(slope / c.out("slopeEfficiency") - 1) < 1e-3 && Math.abs(rise / c.out("temperatureRise") - 1) < 1e-3,
    };
  },
});
