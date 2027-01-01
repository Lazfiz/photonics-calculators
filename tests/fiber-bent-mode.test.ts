import test from "node:test";
import assert from "node:assert/strict";

import {
  MAX_BENT_V, airyAiScaled, bendLossCoefficient, bendLossGap, bendLossPerTurnDb, bendLossVsRadius, bentModeLossCoefficient,
} from "../src/physics/fiber-optics/bent-fiber-mode";
import { lp01Mode, vNumber, type StepIndexFiber } from "../src/physics/fiber-optics/macro-bending-loss";
import { DB_PER_E_FOLD, besselK } from "../src/physics/math";

/** Fibre from core radius (µm), cladding index and NA. */
const fibre = (a: number, n2: number, NA: number): StepIndexFiber => ({ a: a * 1e-6, n1: Math.hypot(n2, NA), NA });
/** dB/m at an effective radius in mm. */
const dBPerMetre = (f: StepIndexFiber, nm: number, mm: number) => DB_PER_E_FOLD * bendLossCoefficient(f, nm * 1e-9, mm * 1e-3);
const within = (actual: number, expected: number, tol: number, label: string) =>
  assert.ok(Math.abs(actual / expected - 1) <= tol, `${label}: ${actual} vs ${expected}`);

const smf: StepIndexFiber = { a: 4.1e-6, n1: 1.4494, NA: 0.1246 };
const nm1550 = 1550e-9;

test("beam-propagation results of Schermer and Cole 2007, Fig. 10: 15 points, cores of 6 to 25 µm", () => {
  // IEEE J. Quantum Electron. 43, 899, doi:10.1109/JQE.2007.903364. Cladding index 1.52 (p. 901), NA 0.1, 1064 nm; the axis is the
  // effective radius in mm. dB/m read from the plot to about 5 %.
  const points: [number, number, number][] = [
    [3, 6.19, 3920], [3, 9.31, 1260], [3, 12.38, 448], [3, 18.59, 52.4], [3, 24.78, 6.38],
    [4, 6.19, 1390], [4, 9.31, 192], [4, 12.38, 24.8], [4, 18.59, 0.423],
    [6.25, 6.19, 422], [6.25, 9.31, 16.5], [6.25, 12.38, 0.573],
    [12.5, 6.19, 254], [12.5, 9.31, 5.32], [12.5, 12.38, 0.082],
  ];
  for (const [a, R, dB] of points) within(dBPerMetre(fibre(a, 1.52, 0.1), 1064, R), dB, 0.065, `core radius ${a} µm, R_eff ${R} mm`);
});

test("beam-propagation results of Schermer and Cole 2007, Fig. 8: LP01 of a 25 µm core, NA 0.06", () => {
  // Cladding index 1.46; the radii are real ones, and eq. 3 of the paper makes the effective radius 1.253 times larger.
  // At the shortest radii the curve is steep: a reading error of 1 % in R moves the loss by up to 12 %.
  const points: [number, number, number][] = [
    [633, 6.29, 3920], [633, 9.47, 889], [633, 12.58, 150], [633, 15.72, 21.3], [633, 18.86, 2.83], [633, 22.04, 0.356],
    [830, 7.86, 3390], [830, 11.81, 950], [830, 15.76, 181], [830, 19.67, 31.4], [830, 23.62, 4.77], [830, 27.53, 0.714],
    [830, 31.48, 0.1],
  ];
  for (const [nm, R, dB] of points) within(dBPerMetre(fibre(12.5, 1.46, 0.06), nm, R * 1.253), dB, 0.19, `${nm} nm, R ${R} mm`);
});

test("a separate two-dimensional solution: 180.1 and 212.2 dB/m, 3 to 4 % below the loss here", () => {
  // The wave equation of the tilted index on a square grid with an absorbing edge (finite differences, own script, grid 0.08 to 0.04 core
  // radii: 180.0 to 180.2 and 212.1 to 212.4 dB/m). It needs no golden rule, so the difference is what that approximation costs at tight bends.
  within(dBPerMetre(fibre(4, 1.52, 0.1), 1064, 9.31), 180.1, 0.045, "4 µm core, NA 0.1, 1064 nm, R_eff 9.31 mm");
  within(dBPerMetre(smf, 1550, 7.5), 212.2, 0.035, "4.1 µm core, NA 0.1246, 1550 nm, R_eff 7.5 mm");
});

test("a finer grid changes the loss by less than 2 %, from V = 0.5 to the largest V solved", () => {
  for (const V of [0.5, 0.7, 1, 2.07, 4, 8, 14, MAX_BENT_V]) {
    const f = fibre((V * 1.064) / (2 * Math.PI * 0.1), 1.45, 0.1);
    const W = lp01Mode(V).W;
    // Radii that put the caustic 2 to 20 decay lengths outside the core, so that every V gets the same range of tightness.
    const beta = (2 * Math.PI * 1.45) / 1064e-9;
    let found = 0;
    for (const decays of [2, 3, 5, 8, 12, 20]) {
      const R = (2 * beta ** 2 * f.a ** 3 * (1 + decays / W)) / W ** 2;
      const coarse = bentModeLossCoefficient(f, 1064e-9, R, W, 1);
      if (Number.isNaN(coarse)) continue;
      within(coarse, bentModeLossCoefficient(f, 1064e-9, R, W, 2), 0.02, `V ${V}, R ${R * 1e3} mm`);
      found++;
    }
    assert.ok(found >= 4, `only ${found} losses found at V = ${V}`);
  }
});

test("large radii: the loss goes over into Marcuse's formula", () => {
  // Marcuse, J. Opt. Soc. Am. 66, 216 (1976): straight-fibre field and eigenvalue, asymptotic in R.
  const marcuse = (f: StepIndexFiber, lambda: number, R: number) => {
    const { U, V, W } = lp01Mode(vNumber(f, lambda));
    const kappa = U / f.a, gamma = W / f.a, beta2 = ((2 * Math.PI * f.n1) / lambda) ** 2 - kappa ** 2;
    return (Math.sqrt(Math.PI) * kappa ** 2 * Math.exp((-2 * gamma ** 3 * R) / (3 * beta2))) /
      (2 * gamma ** 1.5 * V ** 2 * Math.sqrt(R) * besselK(1, W) ** 2);
  };
  // The formula as programmed here gave 2.622 dB/turn at 10 mm in an independent script (golden value of the former page).
  within(DB_PER_E_FOLD * marcuse(smf, nm1550, 0.01) * 2 * Math.PI * 0.01, 2.622, 1e-3, "formula");
  const ratio = (R: number) => bendLossCoefficient(smf, nm1550, R) / marcuse(smf, nm1550, R);
  // The bend moves the field, so the difference falls off as 1/R: 7.5, 3.0 and 1.5 %.
  for (const [mm, tol] of [[25, 0.09], [62.6, 0.035], [125, 0.018]]) within(ratio(mm * 1e-3), 1, tol, `R ${mm} mm`);
  assert.ok(ratio(0.0125) < ratio(0.025) && ratio(0.025) < ratio(0.0626) && ratio(0.0626) < ratio(0.125));
});

test("scaled Airy function: Ai(0), Ai(1), and both branches agree where they meet", () => {
  within(airyAiScaled(0), 0.355028053887817, 1e-13, "Ai(0)"); // DLMF 9.2.3
  within(airyAiScaled(1) * Math.exp(-2 / 3), 0.135292416312881, 1e-12, "Ai(1)"); // DLMF table 9.9 / Abramowitz & Stegun 10.11
  within(airyAiScaled(6), airyAiScaled(6 + 1e-9), 2e-6, "at the switch");
});

test("no result: the reason is named, and no number is given", () => {
  const nan = (v: number, label: string) => assert.ok(Number.isNaN(v), `${label}: ${v}`);
  nan(bendLossCoefficient(smf, nm1550, 0), "R = 0");
  nan(bendLossCoefficient(smf, nm1550, -0.01), "R < 0");
  nan(bendLossCoefficient(smf, nm1550, NaN), "R NaN");
  assert.equal(bendLossCoefficient(smf, nm1550, Infinity), 0);
  nan(bendLossCoefficient({ ...smf, NA: 1.5 }, nm1550, 0.01), "NA above the index");
  nan(bendLossCoefficient(smf, 20e-6, 0.01), "V = 0.16");
  assert.match(bendLossGap(smf, 20e-6), /V must be at least/);
  const large = fibre(60, 1.45, 0.1);
  assert.ok(vNumber(large, 1064e-9) > MAX_BENT_V);
  nan(bendLossCoefficient(large, 1064e-9, 0.1), "V above the limit");
  assert.match(bendLossGap(large, 1064e-9), /V is above 20/);
  // So tight that the mode is gone.
  nan(bendLossCoefficient(smf, nm1550, 0.5e-3), "R = 0.5 mm");
  assert.match(bendLossGap(smf, nm1550), /too tight|so tight/);
  // A straight-fibre mode solved at another wavelength is refused.
  nan(bendLossCoefficient(smf, nm1550, 0.01, lp01Mode(2)), "mode of another V");
});

test("loss against radius for the charts: falling, above the floor, equal to the single values", () => {
  const curve = bendLossVsRadius(smf, nm1550, { from: 1e-3, to: 30e-3, points: 30 }, 1e-4, true);
  assert.ok(curve.R.length > 10 && curve.R[0] > 1e-3 && curve.R.at(-1)! < 30e-3, "gaps left out at both ends");
  curve.dB.forEach((dB, i) => {
    assert.ok(dB >= 1e-4 && (i === 0 || dB < curve.dB[i - 1]), `point ${i}`);
    assert.equal(dB, bendLossPerTurnDb(smf, nm1550, curve.R[i], undefined, true));
  });
  assert.deepEqual(bendLossVsRadius(smf, 20e-6, { from: 1e-3, to: 30e-3, points: 30 }, 1e-4, true), { R: [], dB: [] });
});
