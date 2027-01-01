import assert from "node:assert/strict";
import test from "node:test";

import { gainTemperatureSummary } from "../src/physics/detectors/gain-temperature";

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

// Crowell & Sze, Appl. Phys. Lett. 9, 242 (1966), doi:10.1063/1.1754731; Miller, Phys. Rev. 99, 1234 (1955).
const apd = { detector: "apd" as const, gainRef: 10, tempRef: 22, breakdown: 50, margin: 4, vbrCoeff: 0.14, pmtCoeff: -0.3 };

test("gainTemperatureSummary: APD, hand-worked", () => {
  // n = ln(0.9)/ln(0.92) = 1.2635942; V_br(0 °C) = 46.92 → M = 40.466142; V_br(60 °C) = 55.32 → M = 4.8089644
  const r = gainTemperatureSummary(apd, 0, 60);
  assertRel(r.exponent, 1.2635942, 1e-7, "n");
  assertRel(r.gainAtMin, 40.466142, 1e-7, "M(0)");
  assertRel(r.gainAtMax, 4.8089644, 1e-7, "M(60)");
  assertRel(r.ratio, 8.4147311, 1e-7, "ratio");
  assertRel(r.coeffPercent, -3.1842573, 1e-7, "coefficient");
  assertRel(r.bias, 46, 1e-12, "bias");
  assertRel(r.breakdownTemp, -6.5714286, 1e-7, "breakdown temperature");
});

test("gainTemperatureSummary: APD gain diverges once V_br(T) falls to the bias", () => {
  // V_br(T) = 50 + 0.14·(T − 22) = 46 at T = −6.57 °C
  assert.equal(gainTemperatureSummary(apd, -20, 60).gainAtMin, Infinity);
});

test("gainTemperatureSummary: a second APD close to breakdown", () => {
  // M_ref = 50 at 25 °C, V_br = 100 V, V = 97 V, γ = 0.5 V/K: n = ln(0.98)/ln(0.97) = 0.66327094; V_br(22 °C) = 98.5, V_br(45 °C) = 110.
  const r = gainTemperatureSummary({ ...apd, gainRef: 50, tempRef: 25, breakdown: 100, margin: 3, vbrCoeff: 0.5 }, 22, 45);
  assertRel(r.gainAtMin, 98.74936700684714, 1e-8, "M(22)");
  assertRel(r.gainAtMax, 12.494601551062335, 1e-8, "M(45)");
  assertRel(r.coeffPercent, -16.25013814058408, 1e-8, "coefficient");
});

test("gainTemperatureSummary: APD from the measured slope, hand-worked", () => {
  // u/(1 − e^(−u)) = S·D with u = 1 and D = 50 V: S = 1/(50·(1 − 1/e)) = 3.1639534 %/V, s = 0.02 per V, K = 50·(e − 1).
  const p = { ...apd, gainCurve: "slope" as const, gainRef: 50, tempRef: 20, breakdown: 400, margin: 50, vbrCoeff: 0.5, gainSlope: 100 / (50 * (1 - 1 / Math.E)) };
  const r = gainTemperatureSummary(p, 0, 120);
  // 0 °C: V_br − V = 40 V, M = 50(e − 1)/(e^0.8 − 1) = 70.10; 120 °C: 100 V, M = 50(e − 1)/(e² − 1) = 50/(e + 1) = 13.447.
  assertRel(r.gainAtMin, (50 * (Math.E - 1)) / (Math.exp(0.8) - 1), 1e-12, "M(0)");
  assertRel(r.gainAtMax, 50 / (Math.E + 1), 1e-12, "M(120)");
  assertRel(r.coeffPercent, -3.1639534 * 0.5, 1e-7, "coefficient");
  assertRel((r.gainAt(20.001) - r.gainAt(19.999)) / 0.002 / 50, r.coeffPercent / 100, 1e-6, "slope of M(T)");
  assert.equal(r.gainAt(-80), Infinity);
  assert.ok(Number.isNaN(r.exponent));
  // A gain that diverges at V_br rises at least as 1/(V_br − V) = 2 %/V.
  assert.ok(Number.isNaN(gainTemperatureSummary({ ...p, gainSlope: 2 }, 0, 120).gainAtMin));
});

test("gainTemperatureSummary: PMT M = M_ref·exp(β·ΔT), no APD outputs", () => {
  // 10·exp(−0.003·(0 − 22)) = 10.682267; 10·exp(−0.003·38) = 8.9225796
  const r = gainTemperatureSummary({ ...apd, detector: "pmt" }, 0, 60);
  assertRel(r.gainAtMin, 10.682267, 1e-7, "M(0)");
  assertRel(r.gainAtMax, 8.9225796, 1e-7, "M(60)");
  assert.equal(r.coeffPercent, -0.3);
  assert.ok(Number.isNaN(r.exponent) && Number.isNaN(r.bias) && Number.isNaN(r.breakdownTemp));
});
