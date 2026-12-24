import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/cosmic-rays",
  title: "Cosmic rays in three 15-minute exposures",
  scenario:
    "A cooled camera with 15 × 15 mm and 9 µm pixels takes three exposures of 15 minutes. Particles from the sky, mostly muons, leave bright spots in every one. " +
    "How many, and are three exposures enough to remove them?",
  inputs: { sensorArea: 2.25, exposureTime: 900, pixelSize: 9, thickness: 14, numFrames: 3 },
  results: ["hits", ["hits99", 2], "mpvCharge", "pixelsHitPerFrame", "hitFraction"],
  steps(c) {
    return [
      `At one particle per cm² and minute, an exposure collects ${c.output("hits")} hits, and rarely more than ${c.output("hits99", 2)}.`,
      `Most leave about ${c.output("mpvCharge")} on a path of ${c.output("path")}, spread over ${c.value(c.out("pixelsPerTrack"), "pixels", 2)}. That stands out clearly against a dark image.`,
      `In each exposure ${c.value(c.out("pixelsHitPerFrame"), "pixels")} are hit, ${c.output("hitFraction")} of the sensor.`,
      "The median of three images removes a hit unless the same pixel is struck twice. Several shorter exposures therefore beat one long one, as long as the read noise allows it.",
    ];
  },
  check(c) {
    const pixels = (15 / 0.009) ** 2;
    const share = c.out("pixelsHitPerFrame") / pixels;
    const twice = 3 * share ** 2 * pixels;
    return {
      text:
        `2.25 cm² × 15 min × 1 is ${c.value(2.25 * 15, "hits", 4)}. With ${c.value(pixels / 1e6, "million pixels")}, the chance that some pixel is hit in two of the three exposures is about ${c.value(100 * twice, "%", 1)}.`,
      pass: Math.abs((2.25 * 15) / c.out("hits") - 1) < 1e-6 && twice < 0.01,
    };
  },
});
