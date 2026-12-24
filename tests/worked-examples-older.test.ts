// Findings of the review of the older worked examples (docs/audit/review-2026-12-examples.md). Each number is worked out
// here by hand, not with the page's functions.
import { test } from "node:test";
import assert from "node:assert/strict";

import { findExample } from "../src/examples";
import { runExample } from "../src/examples/run";

/** The example of a page as the reader sees it: scenario, steps and check in one string. */
function told(href: string): string {
  const run = runExample(findExample(href)!);
  return [findExample(href)!.scenario, ...run.steps, run.check.text].join(" ").replace(/\s/g, " ");
}

test("bare diode: the example says that the cornea, not the retina, sets the optical density at the diode", () => {
  // Retinal limit at 808 nm, 10 s: 10 C_A = 16.4 W/m² over a 7 mm pupil, 0.633 mW, OD 2.50. The 50 µm spot peaks at
  // 8P/(πd²) = 2.04e8 W/m²; the skin limit 11 C_A t^0.25 kJ/m² over 10 s, doubled for the eye, gives OD 4.50.
  const cA = 10 ** (0.002 * 108);
  const retina = Math.log10(0.2 / (10 * cA * Math.PI * 0.0035 ** 2));
  const cornea = Math.log10((8 * 0.2) / (Math.PI * 50e-6 ** 2) / ((2 * 11e3 * cA * 10 ** 0.25) / 10));
  assert.ok(Math.abs(retina - 2.5) < 0.005 && Math.abs(cornea - 4.5) < 0.005);
  const text = told("/laser-safety/diode-laser-safety");
  assert.match(text, /optical density of 4\.50/);
  assert.match(text, /cornea/);
});

/** Loss in dB between Gaussian modes of radii w1 and w2 (µm), offset d (µm) and tilted by q rad/µm, from the overlap integral. */
function overlapLoss(w1: number, w2: number, d: number, q: number): number {
  let re = 0, im = 0, y = 0, n1 = 0, n2 = 0;
  for (let x = -30; x <= 30; x += 0.02) {
    const a = Math.exp(-((x / w1) ** 2)), b = Math.exp(-(((x - d) / w2) ** 2)), b0 = Math.exp(-((x / w2) ** 2));
    re += a * b * Math.cos(q * x);
    im += a * b * Math.sin(q * x);
    y += a * b0;
    n1 += a * a;
    n2 += b0 * b0;
  }
  return -10 * Math.log10(((re * re + im * im) * y * y) / (n1 * n2) ** 2);
}

test("splice: the loss of offset and tilt alone is that of two standard fibres, so the three parts don't add up to the total", () => {
  const q = ((2 * Math.PI * 1.447) / 1.55) * Math.sin((0.3 * Math.PI) / 180);
  const parts = [overlapLoss(5.2, 5.2, 0.8, 0), overlapLoss(5.2, 5.2, 0, q), overlapLoss(5.2, 4.6, 0, 0)];
  const total = overlapLoss(5.2, 4.6, 0.8, q);
  assert.deepEqual(parts.map((x) => x.toFixed(4)), ["0.1028", "0.0277", "0.0651"]);
  assert.ok(total - parts[0] - parts[1] - parts[2] > 0.008, `${total}`);
  const text = told("/fiber-optics/splice-loss");
  assert.match(text, /Between two standard fibres the offset/);
  assert.match(text, /more than the sum/);
});

test("point-ahead: 1.22 λ/D is the angle from the axis to the first dark ring, not the width of the beam", () => {
  assert.doesNotMatch(told("/free-space-comms/point-ahead"), /wide to its first dark ring/);
});

test("lasercom link: the share caught and the spot radius belong to different beams", () => {
  // A_t A_r/(λR)² = 1.826e-4. A Gaussian beam that puts this on a 20 cm lens has a radius of 20.9 m; 23.4 m = 20.9 m/√0.8
  // has the on-axis intensity after the transmitter's losses.
  const share = (Math.PI * 0.04 ** 2 * Math.PI * 0.2 ** 2) / (1550e-9 * 1.2e6) ** 2;
  const radius = Math.sqrt((2 * 0.2 ** 2) / share);
  assert.ok(Math.abs(radius - 20.93) < 0.01 && Math.abs(radius / Math.sqrt(0.8) - 23.4) < 0.01);
  const text = told("/free-space-comms/lasercom-link");
  assert.doesNotMatch(text, /the beam is 23\.4 m in radius/);
  assert.match(text, /losses included/);
});

test("adaptive optics link: the example says that the Strehl ratio without correction is too high, and by how much", () => {
  // Mean on-axis intensity of a telescope in Kolmogorov turbulence (Fried 1966): the diffraction-limited MTF times
  // exp(−3.44 (x D/r₀)^(5/3)). At D/r₀ = 1 it is the tabulated 0.445.
  const strehl = (dr0: number) => {
    const n = 20000;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n;
      sum += ((x * 2) / Math.PI) * (Math.acos(x) - x * Math.sqrt(1 - x * x)) * Math.exp(-3.44 * (x * dr0) ** (5 / 3));
    }
    return (8 * sum) / n;
  };
  assert.ok(Math.abs(strehl(1) - 0.445) < 0.001, `${strehl(1)}`);
  assert.equal(strehl(1.274154).toFixed(3), "0.335");
  const text = told("/free-space-comms/adaptive-optics");
  assert.match(text, /0\.335/);
});
