import assert from "node:assert/strict";
import test from "node:test";

import { microchannelPlateSummary } from "../src/physics/detectors/microchannel-plate";

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

// Eberhardt, Appl. Opt. 18, 1418 (1979), doi:10.1364/AO.18.001418: n = α/β, δ = (V/(n·V_c))^0.75, δ₁ = γ(V_in/V_c)^0.75, G = δ₁·δ^(n−1).
const base = {
  plates: 1, diameter: 10e-6, length: 0.4e-3, openAreaRatio: 0.5, voltage: 960, stageSpacing: 2.5, crossover: 30, inputEnergy: 480, qe: 0.25,
};

test("microchannelPlateSummary: hand-worked one-plate case", () => {
  // α = 40: n = 16, 60 V per stage = 2 V_c, δ = 2^0.75 = 1.6817928; δ₁ = 0.5·16^0.75 = 4; G = 4·2^11.25 = 9741.985
  // slope 0.75·15 = 11.25; limit 1e8·0.01 = 1e6; pitch = 10 µm·√(π/(2√3·0.5)) = 13.467736 µm, η = 0.125
  const r = microchannelPlateSummary(base);
  assertRel(r.ld, 40, 1e-12, "α");
  assertRel(r.stages, 16, 1e-12, "n");
  assertRel(r.stageGain, 1.6817928, 1e-7, "δ");
  assertRel(r.inputGain, 4, 1e-12, "δ₁");
  assertRel(r.slope, 11.25, 1e-12, "slope");
  assertRel(r.plateGain, 9741.985, 1e-6, "G");
  assertRel(r.limit, 1e6, 1e-12, "limit");
  assertRel(r.pitch, 13.467736e-6, 1e-6, "pitch");
  assertRel(r.detection, 0.125, 1e-12, "η");
  assert.ok(r.peakPlateGain > r.plateGain && r.optimumLd < r.ld);
  assert.equal(r.saturated, false);
  assert.equal(r.outOfRange, false);
});

test("microchannelPlateSummary: two plates pass the one-channel limit; low voltage and short channels are out of range", () => {
  const two = microchannelPlateSummary({ ...base, plates: 2 });
  assertRel(two.stackGain, 9741.985 ** 2, 1e-6, "stack");
  assert.equal(two.saturated, true);
  // Below n·V_c = 480 V a stage loses electrons.
  assert.equal(microchannelPlateSummary({ ...base, voltage: 470 }).outOfRange, true);
  // α = 4: 1.6 stages.
  assert.equal(microchannelPlateSummary({ ...base, length: 40e-6 }).outOfRange, true);
});
