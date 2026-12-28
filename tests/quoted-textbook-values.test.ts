// Textbook values quoted in the test suites of two open-source packages, against the calculators as the pages and the API run
// them. Except for Hecht's Table 8.6, which we have read, these do not count as independent references
// (docs/unverified-sources.md).
// Examples from sources we did read are in tests/published-examples.test.ts.
// - pypolar 1.3.0 (tests/test_ellipsometry.py, tests/test_mueller.py)
// - ofiber 1.1.0 (tests/test_dispersion.py)
import test from "node:test";
import assert from "node:assert/strict";

import { findSchema } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

function run(href: string, inputs: Record<string, number | string>): Record<string, number> {
  const schema = findSchema(href);
  assert.ok(schema, href);
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  if (!parsed.ok) throw new Error(parsed.error);
  return runSchema(schema, parsed.values).outputs as Record<string, number>;
}

function near(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual - expected) <= tol, `${label}: ${actual} vs ${expected} ± ${tol}`);
}

const FRESNEL = "/polarization/fresnel-polarization";

test("normal-incidence reflectivity of metals: Born & Wolf, Principles of Optics (7th ed.), Table 14.2 (pypolar)", () => {
  // n, nκ, printed R.
  const rows = [[0.2, 3.44, 0.94], [1.44, 5.23, 0.83], [0.47, 2.83, 0.82], [0.62, 2.57, 0.73], [1.51, 1.63, 0.33]];
  for (const [n2, k2, R] of rows) {
    const r = run(FRESNEL, { n1: 1, n2, k2, thetaIDeg: 0 });
    near(r.Rs, R, 0.01, `N = ${n2} − ${k2}i, R_s`);
    near(r.Rp, R, 0.01, `N = ${n2} − ${k2}i, R_p`);
  }
});

test("silicon ellipsometry angles: Archer, Manual on Ellipsometry (1968), fig. 13; Woollam, A Short Course (2001), figs. 2.28–2.29 (pypolar)", () => {
  const archer = run(FRESNEL, { n1: 1, n2: 4.05, k2: 0.028, thetaIDeg: 70 });
  near(archer.psi, 11.8, 0.1, "Archer ψ");
  assert.ok(archer.delta > 175 && archer.delta < 180, `Archer Δ just below 180°: ${archer.delta}`);
  // N, the smallest ψ and the angle where Δ = 90°: crystalline and amorphous silicon.
  for (const [n2, k2, psi, angle] of [[3.875, 0.023, 0.18, 75.53], [4.516, 0.249, 1.65, 77.53]]) {
    const at = (thetaIDeg: number) => run(FRESNEL, { n1: 1, n2, k2, thetaIDeg });
    near(at(angle).psi, psi, 0.01, `ψ_min of ${n2} − ${k2}i`);
    // Δ falls through 90° within the printed ±0.01°.
    assert.ok(at(angle - 0.01).delta > 90 && at(angle + 0.01).delta < 90, `Δ = 90° at ${angle}°`);
    // The ellipsometry page turns the pair back into the printed index.
    const back = run("/thin-film/ellipsometry-measurement", { psiDeg: at(70).psi, deltaDeg: at(70).delta, aoiDeg: 70 });
    near(back.pseudoN, n2, 1e-9, "⟨n⟩");
    near(back.pseudoK, k2, 1e-9, "⟨k⟩");
  }
});

test("largest phase difference in total internal reflection, glass 1.5: 45.2°, Hecht, Optics (4th ed.), fig. 4.44 (pypolar)", () => {
  let most = 0;
  for (let i = 0; i <= 470; i++) {
    const { delta } = run(FRESNEL, { n1: 1.5, n2: 1, k2: 0, thetaIDeg: 42 + i / 10 });
    most = Math.max(most, Math.abs(((delta + 540) % 360) - 180));
  }
  near(most, 45.2, 0.1, "max |δ_p − δ_s|");
});

test("Mueller matrices: Hecht, Optics (4th ed.), Table 8.6 and the example on p. 378 (read in the book)", () => {
  const through = (element1: string, [s0, s1, s2, s3]: number[]) => {
    const r = run("/polarization/mueller-matrix", { element1, s0, s1, s2, s3 });
    return [r.out0, r.out1, r.out2, r.out3];
  };
  const rows: [string, number[], number[]][] = [
    ["qwp-v", [4, 2, 0, 3], [4, 2, -3, 0]], // p. 378
    ["qwp-h", [1, 0, 1, 0], [1, 0, 0, -1]],
    ["qwp-h", [1, 0, 0, 1], [1, 0, 1, 0]],
    ["45-polarizer", [1, 0, 0, 0], [0.5, 0, 0.5, 0]],
    ["rcp", [1, 0, 0, 0], [0.5, 0, 0, 0.5]],
  ];
  for (const [element, input, want] of rows) {
    through(element, input).forEach((v, i) => near(v, want[i], 1e-12, `${element} on [${input}], S${i}`));
  }
});

test("Stokes vectors of elliptical light, b/a = 1/2: Shurcliff, Polarized Light (1962), Table 2.1 (pypolar)", () => {
  for (const [Q, psi] of [[0.6, 0], [-0.6, 90]]) {
    const r = run("/polarization/stokes", { I: 1, Q, U: 0, V: 0.8 });
    near(r.axisRatio, 0.5, 1e-12, "b/a");
    near(Math.abs(r.psi), psi, 1e-9, "azimuth");
    near(r.docp, 0.8, 1e-12, "right-handed");
  }
});

test("V d²(bV)/dV² of LP01: Ghatak & Thyagarajan, An Introduction to Fiber Optics, Table 10.3 (ofiber)", () => {
  const NA = 0.01; // weakly guiding, as in the table's b(V)
  const wavelength = 1550;
  const Vb = (V: number) => {
    const coreRadius = (V * wavelength * 1e-3) / (2 * Math.PI * NA);
    const r = run("/fiber-optics/mode-field-diameter", { wavelength, coreRadius, na: NA, coreIndex: 1.45 });
    near(r.V, V, 1e-9, "V");
    return V * r.b;
  };
  const h = 0.01;
  // V is printed to 0.001, which moves the third row by 0.001.
  for (const [V, want] of [[2.344, 0.224], [1.983, 0.477], [1.656, 0.843]]) {
    near((V * (Vb(V + h) - 2 * Vb(V) + Vb(V - h))) / h ** 2, want, 2e-3, `V = ${V}`);
  }
});
