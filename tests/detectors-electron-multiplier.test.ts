import test from "node:test";
import assert from "node:assert/strict";

import {
  analogSnr, anodeSensitivity, channelGain, channelInputGain, channelStageGain, channelStages, dynodeExcessNoise, dynodeGain, excessNoiseFromFwhm,
  FWHM_PER_SIGMA, hexagonalPitch, optimumChannelStages, photonCountingSnr, pulseResolutionFwhm,
  saturatedChannelGain, stackedGain, uniformDynodes,
} from "../src/physics/detectors/electron-multiplier";

const close = (actual: number, expected: number, rel: number, msg = "") =>
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${msg} ${actual} vs ${expected}`);

test("dynode chain gain and noise figure (Hamamatsu PMT handbook, 4th ed., Eq. 4-25 to 4-26)", () => {
  const chain = uniformDynodes(3.5, 10);
  // 3.5¹⁰ = 275 854.735…
  close(dynodeGain(chain), 275854.7353515625, 1e-12);
  // Equal stages: F = 1 + (1 − δ⁻ⁿ)/(δ − 1) = 1 + 0.4·(1 − 3.6252e-6) = 1.39999855, just under δ/(δ − 1) = 1.4.
  close(dynodeExcessNoise(chain), 1 + (1 - 3.5 ** -10) / 2.5, 1e-14);
  close(dynodeExcessNoise(chain), 1.3999985499, 1e-9);
  close(dynodeExcessNoise(uniformDynodes(3.5, 60)), 3.5 / 2.5, 1e-14);
  // Two Poisson stages of mean 4 then 2, by the branching-process variance: E = 8,
  // Var = E[Z₁]·Var(2) + Var(Z₁)·2² = 4·2 + 4·4 = 24, F = 1 + 24/64 = 1.375 = 1 + 1/4 + 1/8.
  close(dynodeExcessNoise([4, 2]), 1.375, 1e-15);
  assert.equal(dynodeGain([]), 1);
  assert.equal(dynodeExcessNoise([]), 1);
  assert.ok(Number.isNaN(dynodeGain([3, 0])));
  assert.ok(Number.isNaN(dynodeExcessNoise([3, -1])));
  assert.deepEqual(uniformDynodes(3, 2.5), []);
});

test("shot-noise SNR of the multiplied photocurrent and of photon counting", () => {
  // PMT page defaults: 2.5e5 photoelectrons/s, 1 nA anode dark current at G = 3.5¹⁰ → 22 626.07 e⁻/s at the
  // cathode, 100 MHz, F = 1.39999855: 2.5e5/√(2·1e8·272 626.07·1.39999855) = 0.0286139.
  const dark = 1e-9 / (1.602176634e-19 * 275854.7353515625);
  close(dark, 22626.0719, 1e-8);
  close(analogSnr(2.5e5, dark, 100e6, 1.3999985499), 0.0286139310, 1e-8);
  // Hamamatsu Eq. 4-31 (F = 1, no dark): SNR = √(I_k/(2eB)) = 1.75e3·√(I_k[µA]/B[MHz]); 1 µA, 1 MHz → √3.1207539e6 = 1766.5657.
  close(analogSnr(1e-6 / 1.602176634e-19, 0, 1e6, 1), 1766.5657466, 1e-9);
  // Counting over 1 s: 2500/√2510 = 49.900299; analog in B = 1/(2T) with F = 2: 2500/√(2·0.5·2510·2) = 35.284840.
  close(photonCountingSnr(2500, 10, 1), 49.900299003, 1e-10);
  close(analogSnr(2500, 10, 0.5, 2), 35.284839809, 1e-10);
  // Counting in T equals analog in B = 1/(2T) with F = 1.
  close(analogSnr(2500, 10, 0.5, 1), photonCountingSnr(2500, 10, 1), 1e-14);
  assert.ok(Number.isNaN(analogSnr(0, 0, 1e6, 1)));
  assert.ok(Number.isNaN(analogSnr(1, 0, 1e6, 0.5)));
  assert.ok(Number.isNaN(photonCountingSnr(1, 0, 0)));
});

test("anode sensitivity, single-electron noise figure and pulse resolution", () => {
  // qλ/(hc) at 410 nm = 410/1239.841984 = 0.3306873 A/W; × QE 0.25 × G 1e6 = 82 671.83 A/W.
  close(anodeSensitivity(0.25, 410e-9, 1e6), 82671.825, 1e-7);
  assert.ok(Number.isNaN(anodeSensitivity(1.2, 410e-9, 1e6)));
  close(FWHM_PER_SIGMA, 2.3548200450, 1e-10);
  // A saturated single-electron peak of 50 % FWHM (Wiza 1979, "50 % or better"): F = 1 + (0.5/2.35482)² = 1.045084.
  close(excessNoiseFromFwhm(0.5), 1.0450842200, 1e-9);
  assert.equal(excessNoiseFromFwhm(0), 1);
  // 25 photoelectrons with F = 2 (exponential pulse heights): 2.35482·√(2/25) = 66.60 % FWHM; with F = 1, 47.10 %.
  close(pulseResolutionFwhm(25, 2), 0.6660436889, 1e-9);
  close(pulseResolutionFwhm(25, 1), 0.4709640090, 1e-9);
  assert.ok(Number.isNaN(pulseResolutionFwhm(0, 2)));
});

test("Eberhardt's channel gain (Appl. Opt. 18, 1418, eq. 7, 13, 14, 17)", () => {
  // α = 40, β = 2.5, V_c = 30 V: 16 stages; at 960 V each takes 60 V = 2 V_c and multiplies by 2^0.75.
  close(channelStages(40, 2.5), 16, 1e-15);
  close(channelStageGain(960, 16, 30), 2 ** 0.75, 1e-15);
  // First stage: 480 V = 16 V_c gives 16^0.75 = 8, times 0.5 open area.
  close(channelInputGain(480, 30, 0.5), 4, 1e-15);
  close(channelGain(960, 16, 30, 4), 4 * 2 ** 11.25, 1e-13);
  // At n·V_c only the first stage multiplies.
  close(channelGain(480, 16, 30, 4), 4, 1e-15);
  // The best number of stages is a maximum.
  const best = optimumChannelStages(1000, 30);
  const at = (n: number) => channelGain(1000, n, 30, 4);
  assert.ok(at(best) > at(best * 1.02) && at(best) > at(best * 0.98));
  assert.ok(Number.isNaN(optimumChannelStages(30, 30)));
  assert.ok(Number.isNaN(channelGain(0, 16, 30, 4)));
  assert.ok(Number.isNaN(channelGain(1000, 16, 0, 4)));
});

test("space-charge limit and hexagonal channel pitch", () => {
  // Wiza 1979 §2.2: a 1 mm channel saturates at 10⁸, so a 10 µm channel at 10⁶.
  close(saturatedChannelGain(1e-3), 1e8, 1e-15);
  close(saturatedChannelGain(10e-6), 1e6, 1e-12);
  // 25 µm pores: 2.5e6, Wiza's "low 10⁶ range" for curved-channel plates.
  close(saturatedChannelGain(25e-6), 2.5e6, 1e-12);
  // Stacks: 1024² = 1 048 576; 10¹⁶⁰ per plate overflows for two plates.
  assert.equal(stackedGain(1024, 2), 1048576);
  assert.ok(Number.isNaN(stackedGain(1e160, 2)));
  assert.ok(Number.isNaN(stackedGain(1024, 0)));
  // Hexagonal lattice: OAR = π d²/(2√3 p²). 10 µm at 60 %: p = 10·√(π/(2√3·0.6)) = 12.2943 µm.
  close(hexagonalPitch(10e-6, 0.6), 12.294305471e-6, 1e-9);
  // Touching channels: OAR = π/(2√3) = 0.9069 gives p = d.
  close(hexagonalPitch(10e-6, Math.PI / (2 * Math.sqrt(3))), 10e-6, 1e-14);
  assert.ok(Number.isNaN(hexagonalPitch(10e-6, 0.95)));
  assert.ok(Number.isNaN(saturatedChannelGain(0)));
});
