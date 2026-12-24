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

test("adaptive optics link: the example's Strehl ratio without correction is the long-exposure one", () => {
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
  assert.match(text, /Strehl ratio is 0\.335/);
  assert.match(text, /uncorrected Strehl ratio of 0\.335/);
});

test("840 nm scanner: the example calls 0.75 mW the power on the cornea, not the exposure limit", () => {
  // ICNIRP 2013, point source, 10 s and longer: 10 C_A W/m² = 19.05 W/m² over a 7 mm pupil is 0.733 mW, below 0.75 mW.
  const limit = 10 * 10 ** (0.002 * 140) * Math.PI * 0.0035 ** 2 * 1e3;
  assert.equal(limit.toFixed(3), "0.733");
  assert.doesNotMatch(told("/imaging/optical-coherence"), /limit allows 0\.75 mW/);
});

test("polarizing cube: the quoted transmission is that of five pairs and one more high-index layer", () => {
  const { sqrt, sin, PI } = Math;
  /** Transmittance at the design wavelength, where every layer is a quarter wave: M = [0, i/y; iy, 0] for each. */
  const T = (layers: number[], n0: number, s: number, pol: "s" | "p") => {
    const y = (n: number) => (pol === "p" ? n / sqrt(1 - (s / n) ** 2) : n * sqrt(1 - (s / n) ** 2));
    const Y = layers.reduceRight((load, n) => y(n) ** 2 / load, y(n0));
    return 1 - ((y(n0) - Y) / (y(n0) + Y)) ** 2;
  };
  const pairs = Array.from({ length: 5 }, () => [2.35, 1.38]).flat(), s = 1.667 * sin(PI / 4);
  assert.equal((100 * T(pairs, 1.667, s, "p")).toFixed(1), "98.7");
  assert.equal((100 * T([...pairs, 2.35], 1.667, s, "p")).toFixed(1), "93.6");
  const text = told("/polarization/polarizing-beamsplitter");
  assert.match(text, /93\.6 %/);
  assert.match(text, /one more layer of TiO₂/);
});

test("quarter-wave plate: at 650 nm the plate has 13.85 waves, because the birefringence of quartz falls with the wavelength", () => {
  // G. Ghosh, Opt. Commun. 163, 95 (1999), quartz at room temperature.
  const no = (l: number) => Math.sqrt(1.28604141 + (1.07044083 * l * l) / (l * l - 0.0100585997) + (1.10202242 * l * l) / (l * l - 100));
  const ne = (l: number) => Math.sqrt(1.28851804 + (1.09509924 * l * l) / (l * l - 0.0102101864) + (1.15662475 * l * l) / (l * l - 100));
  const waves = (l: number) => ((ne(l) - no(l)) * 997.3) / l;
  assert.equal(waves(0.633).toFixed(2), "14.25");
  assert.equal(waves(0.65).toFixed(2), "13.85");
  assert.match(told("/polarization/waveplate-order"), /13\.85 waves/);
});

test("copper sputtering: the example says what a worn ring instead of an even disc would change", () => {
  // Cosine law on the axis at h: N/(π(h² + R²)) from an even disc of radius R, N h²/(π(h² + R²)²) from a ring of radius R.
  const perSecond = (0.4 / 1.07 / 1.602176634e-19) * 2.35, solid = (8960 * 6.02214076e23) / 0.063546, s = 0.08 ** 2 + 0.025 ** 2;
  const disc = perSecond / (Math.PI * s) / solid, ring = (perSecond * 0.08 ** 2) / (Math.PI * s * s) / solid;
  assert.equal((disc * 1e9).toFixed(2), "2.93");
  assert.equal((ring * 1e9).toFixed(2), "2.67");
  const text = told("/thin-film/sputtering-deposition");
  assert.match(text, /evenly worn/);
  assert.match(text, /2\.67 nm\/s/);
});

test("pump diode: the example says that the fast-axis angle is a small-angle estimate, and by how much it is low", () => {
  // Gaussian near field, 1/e² radius 0.5 µm at 980 nm: I(θ) = exp(−2 (sin θ/s)²), s = λ/(πw), without and with the obliquity factor cos² θ.
  const s = 0.98 / (Math.PI * 0.5);
  const fwhm = (power: number) => {
    let lo = 0, hi = Math.PI / 2;
    for (let i = 0; i < 60; i++) {
      const t = (lo + hi) / 2;
      if (Math.exp(-2 * (Math.sin(t) / s) ** 2) * Math.cos(t) ** power > 0.5) lo = t; else hi = t;
    }
    return (2 * lo * 180) / Math.PI;
  };
  assert.equal(fwhm(0).toFixed(0), "43");
  assert.equal(fwhm(2).toFixed(0), "39");
  // The Rayleigh-Sommerfeld integral has the factor.
  assert.match(told("/wave-optics/diode-laser-resonator"), /39\.1° across the layers and 10\.5° along/);
});
