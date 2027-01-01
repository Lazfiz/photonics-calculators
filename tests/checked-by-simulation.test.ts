/**
 * Calculators for which no usable published value was found, checked against a simulation instead. Each simulation
 * follows single events (photons, electrons, molecules, tiles) from the assumptions stated on the page and never uses
 * the page's formula. It shows that the formula follows from its assumptions, not that a real device behaves like that,
 * so these pages stay "not compared yet" in docs/published-comparisons.md. Seeds are fixed: every run gives the same numbers.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { c } from "../src/physics/constants";
import { createRng, gaussian, type Rng } from "../src/physics/random";
import afterpulsing from "../src/schemas/detectors/afterpulsing";
import intensifiedCcd from "../src/schemas/detectors/intensified-ccd";
import deconvolution from "../src/schemas/imaging/deconvolution";
import stitching from "../src/schemas/imaging/stitching";
import { parseInputs, runSchema } from "../src/schemas/run";
import timeResolved from "../src/schemas/spectroscopy/time-resolved";
import type { CalculatorSchema } from "../src/schemas/types";

/** Page results in the units of the page. */
function page(schema: CalculatorSchema, inputs: Record<string, number> = {}): Record<string, number> {
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  assert.ok(parsed.ok);
  return Object.fromEntries(Object.entries(runSchema(schema, parsed.values).outputs).map(([k, v]) => [k, v ?? NaN]));
}

function near(simulated: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(simulated / expected - 1) < tol, `${label}: simulated ${simulated}, page ${expected}`);
}

const exponential = (rng: Rng, mean: number) => -mean * Math.log(1 - rng());

/** Poisson number: arrivals counted one by one, and a rounded normal number for means above 500. */
function poisson(rng: Rng, mean: number): number {
  if (mean > 500) return Math.round(mean + Math.sqrt(mean) * gaussian(rng));
  let n = 0;
  for (let t = exponential(rng, 1); t < mean; t += exponential(rng, 1)) n++;
  return n;
}

// --- /detectors/afterpulsing ---

interface Trap { eta: number; tau: number }

/** Photon counter followed event by event: every avalanche fills the traps, and a carrier released while the diode is live fires it again. */
function simulateCounter(rng: Rng, traps: Trap[], deadTime: number, rate: number, photons: number) {
  let pending: number[] = []; // release times still to come
  let liveAt = 0;
  let photonAt = exponential(rng, 1 / rate);
  let seen = 0, fromPhotons = 0, afterpulses = 0, filled1 = 0, lost1 = 0, now = 0;
  while (seen < photons) {
    let k = -1;
    for (let i = 0; i < pending.length; i++) if (pending[i] < (k < 0 ? photonAt : pending[k])) k = i;
    now = k < 0 ? photonAt : pending[k];
    if (k < 0) {
      seen++;
      photonAt = now + exponential(rng, 1 / rate);
    } else {
      pending = pending.filter((_, i) => i !== k);
    }
    if (now < liveAt) continue;
    if (k < 0) fromPhotons++;
    else afterpulses++;
    liveAt = now + deadTime;
    traps.forEach(({ eta, tau }, j) => {
      for (let n = poisson(rng, eta); n > 0; n--) {
        const wait = exponential(rng, tau);
        if (j === 0) {
          filled1++;
          if (wait < deadTime) lost1++;
        }
        pending.push(now + wait);
      }
    });
  }
  return { probability: afterpulses / (fromPhotons + afterpulses), rate: afterpulses / now, photonRate: fromPhotons / now, released1: lost1 / filled1 };
}

test("afterpulsing: a counter followed avalanche by avalanche", () => {
  // One trap, 5 % and 20 ns; 50 ns dead time, 1e5 photons/s.
  const one = page(afterpulsing, { countRate: 1e5 });
  const a = simulateCounter(createRng(1), [{ eta: 0.05, tau: 20e-9 }], 50e-9, 1e5, 1e7);
  near(a.probability * 100, one.afterpulseProbability, 0.015, "P_ap, %");
  near(a.rate, one.afterpulseRate, 0.015, "afterpulse rate, cps");
  near(a.photonRate / 1e6, one.recordedRate, 0.002, "recorded rate, Mcps");
  near(a.released1 * 100, one.trap1Released, 0.002, "released in the dead time, %");
  // Two traps, 100 ns dead time.
  const two = page(afterpulsing, { trapEfficiency2: 0.02, deadTime: 100, countRate: 1e5 });
  const b = simulateCounter(createRng(2), [{ eta: 0.05, tau: 20e-9 }, { eta: 0.02, tau: 200e-9 }], 100e-9, 1e5, 4e6);
  near(b.probability * 100, two.afterpulseProbability, 0.035, "P_ap of two traps, %");
  near(b.rate, two.afterpulseRate, 0.035, "afterpulse rate of two traps, cps");
});

test("afterpulsing: the page warns where its first-order rate leaves the simulation", () => {
  const warnings = (inputs: Record<string, number>) => {
    const parsed = parseInputs(afterpulsing, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
    assert.ok(parsed.ok);
    return runSchema(afterpulsing, parsed.values).warnings.join(" ");
  };
  // 18 % afterpulses: they set off more afterpulses, so the real rate is about 14 % higher.
  const many = { trapEfficiency: 0.5, deadTime: 20, countRate: 1e5 };
  const a = simulateCounter(createRng(3), [{ eta: 0.5, tau: 20e-9 }], 20e-9, 1e5, 2e6);
  near(a.rate, 1.14 * page(afterpulsing, many).afterpulseRate, 0.02, "afterpulse rate at 18 %, 1.14 times the page");
  assert.match(warnings(many), /above 10 %/);
  // Next photon often comes before the slow trap is empty (R·τ = 0.2): the real rate is about 6 % lower.
  const fast = { trapEfficiency2: 0.02, deadTime: 100, countRate: 1e6 };
  const b = simulateCounter(createRng(4), [{ eta: 0.05, tau: 20e-9 }, { eta: 0.02, tau: 200e-9 }], 100e-9, 1e6, 6e6);
  near(b.rate, 0.94 * page(afterpulsing, fast).afterpulseRate, 0.02, "afterpulse rate at R·τ = 0.2, 0.94 times the page");
  assert.match(warnings(fast), /overestimated/);
  assert.equal(warnings({ countRate: 1e5 }), "");
});

// --- /imaging/stitching ---

/** Cholesky factor of a symmetric positive-definite matrix. */
function cholesky(m: number[][]): number[][] {
  const l = m.map((row) => row.map(() => 0));
  for (let i = 0; i < m.length; i++) {
    for (let j = 0; j <= i; j++) {
      let s = m[i][j];
      for (let k = 0; k < j; k++) s -= l[i][k] * l[j][k];
      l[i][j] = i === j ? Math.sqrt(s) : s / l[j][j];
    }
  }
  return l;
}

/** Places a grid of tiles from noisy offsets many times; rms error of each tile, in the unit of sigma. */
function simulateStitching(rng: Rng, cols: number, rows: number, sigma: number, trials: number) {
  const count = cols * rows;
  const edges: [number, number][] = [];
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      if (q + 1 < cols) edges.push([r * cols + q, r * cols + q + 1]);
      if (r + 1 < rows) edges.push([r * cols + q, (r + 1) * cols + q]);
    }
  }
  // Least squares on the offsets with tile 0 held still: normal equations for the other tiles.
  const normal = Array.from({ length: count - 1 }, () => new Array<number>(count - 1).fill(0));
  for (const [a, b] of edges) {
    for (const t of [a, b]) if (t > 0) normal[t - 1][t - 1]++;
    if (a > 0) {
      normal[a - 1][b - 1]--;
      normal[b - 1][a - 1]--;
    }
  }
  const l = cholesky(normal);
  const fitted = new Array<number>(count).fill(0);
  const chained = new Array<number>(count).fill(0);
  for (let t = 0; t < trials; t++) {
    const noise = edges.map(() => sigma * gaussian(rng));
    const x = new Array<number>(count - 1).fill(0);
    edges.forEach(([a, b], e) => {
      x[b - 1] += noise[e];
      if (a > 0) x[a - 1] -= noise[e];
    });
    for (let i = 0; i < x.length; i++) {
      for (let k = 0; k < i; k++) x[i] -= l[i][k] * x[k];
      x[i] /= l[i][i];
    }
    for (let i = x.length - 1; i >= 0; i--) {
      for (let k = i + 1; k < x.length; k++) x[i] -= l[k][i] * x[k];
      x[i] /= l[i][i];
    }
    x.forEach((v, i) => (fitted[i + 1] += (v * v) / trials));
    // Chain: along the first row, then down each column.
    const at = new Array<number>(count).fill(0);
    edges.forEach(([a, b], e) => {
      if (b === a + cols || a < cols) at[b] = at[a] + noise[e];
    });
    at.forEach((v, i) => (chained[i] += (v * v) / trials));
  }
  const summary = (v: number[]) => ({ max: Math.sqrt(Math.max(...v)), rms: Math.sqrt(v.reduce((s, x) => s + x, 0) / count) });
  return { fitted: summary(fitted), chained: summary(chained) };
}

test("image stitching: tiles placed from noisy offsets, and the covered pixels counted", () => {
  for (const [cols, rows, sigma, seed] of [[5, 5, 0.5, 3], [7, 2, 1.5, 4]]) {
    const p = page(stitching, { gridCols: cols, gridRows: rows, positionError: sigma });
    const s = simulateStitching(createRng(seed), cols, rows, sigma, 20000);
    near(s.fitted.max, p.globalMax, 0.02, `${cols} × ${rows}, worst tile, all offsets, px`);
    near(s.fitted.rms, p.globalRms, 0.02, `${cols} × ${rows}, rms, all offsets, px`);
    near(s.chained.max, p.chainMax, 0.02, `${cols} × ${rows}, worst tile, chained, px`);
    near(s.chained.rms, p.chainRms, 0.02, `${cols} × ${rows}, rms, chained, px`);
  }
  // Mosaic of 4 × 3 tiles of 300 × 200 pixels with 15 % overlap: paint every tile and count.
  const p = page(stitching, { gridCols: 4, gridRows: 3, tileWidth: 300, tileHeight: 200, overlapPercent: 15 });
  const covered = new Set<number>();
  for (let r = 0; r < 3; r++) {
    for (let q = 0; q < 4; q++) {
      for (let y = 0; y < 200; y++) for (let x = 0; x < 300; x++) covered.add((r * 170 + y) * 10000 + q * 255 + x); // 15 %: 45 and 30 pixels shared
    }
  }
  assert.equal(p.mosaicWidth * p.mosaicHeight, covered.size);
  near((100 * covered.size) / (12 * 300 * 200), p.efficiency, 1e-9, "efficiency, %");
});

// --- /imaging/deconvolution ---

/** Incoherent transfer of a clear round pupil: share of its cells still inside after a shift by nu pupil diameters. */
function pupilOverlap(nu: number, cells = 1500): number {
  let inside = 0, both = 0;
  for (let i = 0; i < cells; i++) {
    const x = (2 * (i + 0.5)) / cells - 1;
    for (let j = 0; j < cells; j++) {
      const y = (2 * (j + 0.5)) / cells - 1;
      if (x * x + y * y > 1) continue;
      inside++;
      if ((x + 2 * nu) ** 2 + y * y <= 1) both++;
    }
  }
  return both / inside;
}

test("deconvolution: the best linear restoration of blurred, noisy gratings", () => {
  const p = page(deconvolution); // NA 1.4, 550 nm, 30 dB
  const rng = createRng(5);
  const n = 200000;
  const grating = Array.from({ length: n }, () => gaussian(rng)); // contrast of each grating, unit power
  const noise = Array.from({ length: n }, () => Math.sqrt(1e-3) * gaussian(rng)); // 30 dB below
  // The gain that brings the image closest to the object, found by least squares over all gratings.
  const restore = (nu: number) => {
    const h = pupilOverlap(nu);
    let oi = 0, ii = 0;
    for (let k = 0; k < n; k++) {
      const image = h * grating[k] + noise[k];
      oi += grating[k] * image;
      ii += image * image;
    }
    return { gain: oi / ii, contrast: (oi / ii) * h };
  };
  let low = 0.5, high = 0.999;
  for (let k = 0; k < 14; k++) {
    const mid = (low + high) / 2;
    if (restore(mid).contrast > 0.5) low = mid;
    else high = mid;
  }
  const diameter = (2 * 1.4) / 0.55; // of the pupil, lp/µm: it reaches NA/λ on each side
  near(low, p.nuHalf, 0.002, "frequency restored to one half");
  near(1000 / (diameter * low), p.restoredPeriod, 0.002, "finest period restored to one half, nm");
  const gains = Array.from({ length: 25 }, (_, k) => restore(0.85 + 0.005 * k).gain);
  near(Math.max(...gains), p.peakGain, 0.01, "largest gain");
  // Cutoff: the shift at which the last pupil cells stop overlapping.
  let overlap = 0.9, apart = 1.1;
  for (let k = 0; k < 12; k++) {
    const mid = (overlap + apart) / 2;
    if (pupilOverlap(mid) > 0) overlap = mid;
    else apart = mid;
  }
  near(diameter * overlap, p.cutoff, 0.002, "cutoff, lp/µm");
  // First dark ring: pupil waves added up along one axis of the image.
  const amplitude = (r: number) => {
    let sum = 0;
    for (let i = 0; i < 4000; i++) {
      const x = (2 * (i + 0.5)) / 4000 - 1;
      sum += 2 * Math.sqrt(1 - x * x) * Math.cos((2 * Math.PI * 1.4 * x * r) / 550);
    }
    return sum;
  };
  let inner = 150, outer = 300; // nm
  for (let k = 0; k < 40; k++) {
    const mid = (inner + outer) / 2;
    if (amplitude(mid) > 0) inner = mid;
    else outer = mid;
  }
  near(inner, p.rayleighDistance, 0.001, "first dark ring, nm");
});

// --- /detectors/intensified-ccd ---

/** Gamma-distributed number with mean 1 and the given variance (Marsaglia and Tsang 2000, doi:10.1145/358407.358414). */
function gamma(rng: Rng, variance: number): number {
  const shape = 1 / variance;
  const d = (shape < 1 ? shape + 1 : shape) - 1 / 3;
  for (;;) {
    const x = gaussian(rng);
    const v = (1 + x / Math.sqrt(9 * d)) ** 3;
    if (v > 0 && Math.log(1 - rng()) < 0.5 * x * x + d - d * v + d * Math.log(v)) {
      return d * v * (shape < 1 ? (1 - rng()) ** (1 / shape) : 1) / shape;
    }
  }
}

interface Tube { gain: number; kf: number; photons: number; caught: number; read: number; fwhm: number }

/** One exposure after another: photoelectron, MCP pulse, screen photons, caught photons, pixel. Returns the SNR of the best-fitting spot height. */
function simulateTube(rng: Rng, tube: Tube, signal: number, background: number, exposures: number): number {
  const sigma = tube.fwhm / 2.354820045;
  const half = tube.fwhm > 0 ? Math.ceil(3.5 * sigma) : 0; // pixels read on each side of the centre
  const size = 2 * half + 1;
  const reach = half + Math.ceil(3.5 * sigma); // background further out does not reach them
  const charge = new Float64Array(size * size);
  const expose = (events: [number, number][]) => {
    for (const [x0, y0] of events) {
      const electrons = tube.gain * gamma(rng, tube.kf ** 2 - 1);
      // Screen photons come out as a Poisson number, and each is caught by chance, so the caught ones are one too.
      for (let k = poisson(rng, electrons * tube.photons * tube.caught); k > 0; k--) {
        const x = Math.round(x0 + sigma * gaussian(rng)) + half;
        const y = Math.round(y0 + sigma * gaussian(rng)) + half;
        if (x >= 0 && x < size && y >= 0 && y < size) charge[y * size + x]++;
      }
    }
  };
  // Shape of the spot, from one very bright exposure.
  expose(Array.from({ length: 20000 }, () => [0, 0]));
  const total = charge.reduce((s, v) => s + v, 0);
  const shape = charge.map((v) => v / total);
  const weight = shape.reduce((s, v) => s + v * v, 0);
  const height = () => charge.reduce((s, v, i) => s + v * shape[i], 0) / weight;
  let with1 = 0, with2 = 0, offset = 0;
  const area = 2 * reach + 1;
  for (let t = 0; t < exposures; t++) {
    const place = (): [number, number] => [area * (rng() - 0.5), area * (rng() - 0.5)];
    charge.fill(0);
    if (background > 0) expose(Array.from({ length: poisson(rng, background * area * area) }, place));
    const dark = height();
    expose(Array.from({ length: poisson(rng, signal) }, () => [0, 0]));
    if (tube.read > 0) for (let i = 0; i < charge.length; i++) charge[i] += tube.read * gaussian(rng);
    const h = height();
    with1 += h / exposures;
    with2 += (h * h) / exposures;
    offset += dark / exposures;
  }
  return (with1 - offset) / Math.sqrt(with2 - with1 * with1);
}

test("intensified CCD: exposures built up electron by electron", () => {
  // No spread, no read noise, no background, low gain: SNR² = N_pe/F shows the noise factor itself.
  const plain = { mcpGain: 2, fiberCoupling: 0.01, ccdQE: 0.1, ccdReadNoise: 0, backgroundRate: 0, spotFwhm: 0 };
  const p = page(intensifiedCcd, plain);
  const a = simulateTube(createRng(6), { gain: 2, kf: 1.6, photons: 240, caught: 0.001, read: 0, fwhm: 0 }, 3.5, 0, 200000);
  near(3.5 / a ** 2, p.noiseFactor, 0.015, "noise factor at low gain");
  // Spot of 2 pixels, background and read noise.
  const wide = { mcpGain: 10, fiberCoupling: 0.02, ccdQE: 0.3, ccdReadNoise: 5, backgroundRate: 2e6, gate: 1000 };
  const q = page(intensifiedCcd, wide);
  const b = simulateTube(createRng(7), { gain: 10, kf: 1.6, photons: 240, caught: 0.006, read: 5, fwhm: 2 }, 3.5, 0.7, 20000);
  near(b, q.snr, 0.03, "SNR with a 2-pixel spot, background and read noise");
  // Bare CCD at the same light: 5 electrons and 5 electrons of read noise.
  const rng = createRng(8);
  let s1 = 0, s2 = 0;
  for (let t = 0; t < 200000; t++) {
    const v = poisson(rng, 5) + 5 * gaussian(rng);
    s1 += v / 200000;
    s2 += (v * v) / 200000;
  }
  near(s1 / Math.sqrt(s2 - s1 * s1), q.bareSnr, 0.015, "SNR of the bare CCD");
});

// --- /spectroscopy/time-resolved ---

test("pulsed fluorescence lifetime: molecules followed one by one, and the spectrum of the pulse", () => {
  // Half of the excited molecules live 2 ns, half 8 ns; all emit light at the same rate, once per 40 ns on average.
  const p = page(timeResolved, { fraction2: 0.5 });
  const rng = createRng(9);
  const molecules = 2e6;
  let excited = 0, photons = 0, arrival = 0, late = 0;
  for (let k = 0; k < molecules; k++) {
    const life = rng() < 0.5 ? 8 : 2; // ns
    const stay = exponential(rng, life);
    excited += stay;
    if (rng() >= life / 40) continue; // lost without light
    photons++;
    arrival += 0.5 + stay + (0.2 / 2.354820045) * gaussian(rng); // IRF centre and width
    if (stay > 1000 / 80) late++; // next pulse of the 80 MHz laser
  }
  near(excited / molecules, p.amplitudeLifetime, 0.005, "mean time in the excited state, ns");
  near(arrival / photons - 0.5, p.centroidShift, 0.01, "mean delay of the photons, ns");
  near((100 * late) / photons, p.lateFraction, 0.015, "photons after the next pulse, %");

  // 100 fs Gaussian pulse at 800 nm: add up its field at each frequency and find where the power falls to one half.
  const centre = c / 800e-9;
  const power = (f: number) => {
    let re = 0;
    for (let t = -500e-15; t <= 500e-15; t += 0.25e-15) re += Math.sqrt(0.5 ** ((2 * t) / 100e-15) ** 2) * Math.cos(2 * Math.PI * (f - centre) * t);
    return re * re;
  };
  let low = centre, high = centre + 20e12;
  for (let k = 0; k < 40; k++) {
    const mid = (low + high) / 2;
    if (power(mid) > power(centre) / 2) low = mid;
    else high = mid;
  }
  near((2 * (low - centre)) / 1e12, p.bandwidthHz, 1e-5, "bandwidth, THz");
  near((c / (2 * centre - low) - c / low) * 1e9, p.bandwidthNm, 1e-5, "bandwidth, nm");
});
