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
