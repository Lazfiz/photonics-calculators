// macroBendSummary (src/physics/fiber-optics/macro-bending-loss-summary.ts). V, n₂, cutoff and the mode-field fit of Marcuse, Bell Syst.
// Tech. J. 56, 703 (1977), come from an independent script. The bend losses are recorded values of the bent-fibre solver, which
// tests/fiber-bent-mode.test.ts checks against published results.
import assert from "node:assert/strict";
import { test } from "node:test";

import { macroBendSummary } from "../src/physics/fiber-optics/macro-bending-loss-summary";

const close = (actual: number, expected: number, rel = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${actual} vs ${expected}`);

const smf = { a: 4.1e-6, n1: 1.4494, NA: 0.1246 };

test("SMF-28-like fibre at 1550 nm, R = 15 mm, 10 turns, no elasto-optic factor", () => {
  const s = macroBendSummary(smf, 1550e-9, 15e-3, 10, false);
  close(s.V, 2.070856803887589);
  close(s.n2, 1.4440343486219434);
  close(s.dBPerMetre, 0.785158163186039);
  close(s.perTurn, 0.07399941352113946);
  close(s.total, 0.7399941352113946);
  close(s.mfd, 10.084209113123363e-6);
  close(s.cutoff, 1.3347446494627734e-6);
});

test("R = 5 mm", () => {
  const s = macroBendSummary(smf, 1550e-9, 5e-3, 1, false);
  close(s.perTurn, 44.29634123294064);
  close(s.dBPerMetre, 1409.9963336215692);
});

test("elasto-optic correction lowers the loss; V below 0.5 has no result", () => {
  const plain = macroBendSummary(smf, 1550e-9, 15e-3, 1, false);
  const eo = macroBendSummary(smf, 1550e-9, 15e-3, 1, true);
  assert.ok(eo.perTurn < plain.perTurn / 10);
  const weak = macroBendSummary({ a: 0.5e-6, n1: 1.45, NA: 0.01 }, 5000e-9, 15e-3, 1, false);
  assert.ok(Number.isNaN(weak.perTurn) && Number.isNaN(weak.mfd));
  assert.ok(Number.isFinite(weak.V));
});
