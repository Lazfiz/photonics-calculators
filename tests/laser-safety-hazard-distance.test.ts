import test from "node:test";
import assert from "node:assert/strict";

import { averagedOnly, exposureLimit, eyeLimits, limitMaxPower } from "../src/physics/laser-safety/eye-exposure-limits";
import {
  diffuseExposure, diffuseHazardDistance, effectiveDiameterAt, lambertianIrradiance, lambertianSpotIrradiance, limitMaxIrradiance,
  limitSafeDiameter, nominalOcularHazardDistance, rangeToDiameter, requiredOpticalDensity, roundBeam,
} from "../src/physics/laser-safety/hazard-distance";
import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

// Limits: ICNIRP, Health Phys. 105(3), 271–295 (2013), doi:10.1097/HP.0b013e3182983fd4, Table 5 (eye), Table 2 (C_E,
// eqn 5 for an open field of view), Table 8 (apertures). NOHD formula: ANSI Z136.1 App. B, NOHD = (1/φ)√(4P/(πE) − a²)
// with 1/e values (Eq. B51 of the 2007 edition, quoted in A. L. Augustoni, Sandia report SAND2007-5052, p. 31); OD = log10(H/EL) (ANSI Z136.1, EN 207). Diffuse: Lambertian
// ρP/(πr²); α from the 63 % (1/e) diameter (IEC 60825-1:2014 3.10); retinal limits from the 10 cm near point (ICNIRP p. 275).

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

// 400–700 nm, 0.25 s: 18 t^0.75 J/m² over t, 25.456 W/m² (2.546 mW/cm²).
const E_VIS_025 = 18 * Math.pow(0.25, -0.25);

test("safe diameter inverts limitMaxPower and tends to the standards' √(8P/(πE))", () => {
  const thermal = eyeLimits(532e-9)[0];
  const d = limitSafeDiameter(thermal, 1, 0.25);
  assertRel(limitMaxPower(thermal, d, 0.25), 1, 1e-12, "P_max at the safe diameter is P");
  // Hand calculation: 1 W over the 7 mm aperture is within the limit while 1 − exp(−2D²/d²) ≤ q = E·πD²/(4P).
  const q = (E_VIS_025 * Math.PI * 49e-6) / 4;
  assertRel(d, 7e-3 * Math.sqrt(2 / -Math.log(1 - q)), 1e-12, "closed form");
  // d ≫ D: the 1/e² diameter where the peak 8P/(πd²) equals E; the aperture average lowers it by ≈ q/4.
  assertRel(d, Math.sqrt(8 / (Math.PI * E_VIS_025)), 5e-4, "large-beam limit");
  assert.equal(limitSafeDiameter(thermal, 1e-4, 0.25), 0, "0.1 mW is within the limit even through the aperture");
  // 1.5× the power that is safe with all of it inside 7 mm (q = 2/3): the beam must spread a little.
  const p0 = limitMaxPower(thermal, 0, 0.25);
  const dJust = limitSafeDiameter(thermal, 1.5 * p0, 0.25);
  assertRel(dJust, 7e-3 * Math.sqrt(2 / Math.log(3)), 1e-12, "1 − exp(−2D²/d²) = 2/3");
  assertRel(limitMaxPower(thermal, dJust, 0.25), 1.5 * p0, 1e-12, "inverse near the aperture");
  assert.ok(Number.isNaN(limitSafeDiameter(thermal, 1, 1e5)), "t beyond 30 ks");
});

test("NOHD of a round beam: linear and Gaussian spread", () => {
  // 532 nm, 1 W, 1 mm, 1 mrad (1/e²), 0.25 s. ANSI (1/e values a/√2, φ/√2): √(4P/(πE) − a²)/φ = 316.28 m; the default
  // Gaussian growth √(a² + (rφ)²) is that formula, lowered ≈ q/4 by the aperture average.
  const ansi = Math.sqrt(4 / (Math.PI * E_VIS_025) - 0.5e-6) / (1e-3 / Math.SQRT2);
  const n = nominalOcularHazardDistance(532e-9, 1, roundBeam(1e-3, 1e-3), 0.25);
  assertRel(ansi, 316.28, 1e-4, "ANSI formula");
  assertRel(n.distance, ansi, 5e-4, "NOHD vs the ANSI formula");
  assertRel(n.distance, 316.204, 1e-5, "pinned");
  assert.equal(n.limiting, "retinalThermal");
  // Linear growth: (√(4P/(πE)) − a)/φ = 315.28 m, shorter.
  const linear1 = (Math.sqrt(4 / (Math.PI * E_VIS_025)) - 1e-3 / Math.SQRT2) / (1e-3 / Math.SQRT2);
  const nLinear = nominalOcularHazardDistance(532e-9, 1, roundBeam(1e-3, 1e-3, "linear"), 0.25);
  assertRel(linear1, 315.28, 1e-4, "linear formula");
  assertRel(nLinear.distance, 315.206, 1e-5, "linear pinned");
  // The nohd page's defaults (100 mW, 2 mm, 1 mrad): 97.77 m (98.02 m with the peak irradiance).
  const d = limitSafeDiameter(eyeLimits(532e-9)[0], 0.1, 0.25);
  const linear = nominalOcularHazardDistance(532e-9, 0.1, roundBeam(2e-3, 1e-3, "linear"), 0.25).distance;
  assertRel(linear, (d - 2e-3) / 1e-3, 1e-12, "linear: (d − a)/φ");
  assertRel(linear, 97.772, 1e-5, "pinned");
  // A Gaussian beam with its waist at the aperture: √(a² + (rφ)²) = d gives r = √(d² − a²)/φ, a little farther.
  const gaussian = nominalOcularHazardDistance(532e-9, 0.1, roundBeam(2e-3, 1e-3, "gaussian"), 0.25).distance;
  assertRel(gaussian, Math.sqrt(d * d - 4e-6) / 1e-3, 1e-12, "Gaussian");
  assertRel(gaussian, 99.752, 1e-5, "pinned");
  assertRel(effectiveDiameterAt(roundBeam(2e-3, 1e-3, "gaussian"), gaussian), d, 1e-12, "√(a² + (rφ)²) = d there");
});

test("roundBeam defaults to Gaussian growth, the longer NOHD (audit U1)", () => {
  // 2.2 mW, 532 nm, 5 mm, 1 mrad, 0.25 s (docs/audit/fable-2026-11-laser-safety.md U1). E = 18·0.25^−0.25 =
  // 25.456 W/m²; q = E·π(7 mm)²/(4P) = 0.44530; safe diameter 7 mm·√(2/−ln(1 − q)) = 12.8954 mm.
  // Linear (12.8954 − 5)/1 = 7.895 m; Gaussian √(12.8954² − 5²)/1 = 11.887 m.
  const q = (E_VIS_025 * Math.PI * 49e-6) / (4 * 2.2e-3);
  const dSafe = 7e-3 * Math.sqrt(2 / -Math.log(1 - q));
  assertRel(dSafe, 12.8954e-3, 1e-5, "safe diameter");
  assert.equal(roundBeam(5e-3, 1e-3).growth, "gaussian");
  const def = nominalOcularHazardDistance(532e-9, 2.2e-3, roundBeam(5e-3, 1e-3), 0.25).distance;
  const lin = nominalOcularHazardDistance(532e-9, 2.2e-3, roundBeam(5e-3, 1e-3, "linear"), 0.25).distance;
  assertRel(def, Math.sqrt(dSafe * dSafe - 25e-6) / 1e-3, 1e-9, "Gaussian (default)");
  assertRel(def, 11.8866, 1e-5, "pinned");
  assertRel(lin, (dSafe - 5e-3) / 1e-3, 1e-9, "linear");
  assertRel(lin, 7.8954, 1e-5, "pinned");
});

test("NOHD of an elliptical diode beam and of a CO₂ beam on the cornea", () => {
  // 808 nm, 0.5 W, 1 mm, φ = 10 × 30 mrad, 0.25 s. (a + 0.01r)(a + 0.03r) = d² solved by the quadratic formula.
  const beam = { d: [1e-3, 1e-3], phi: [10e-3, 30e-3], growth: "linear" } as const;
  const n = nominalOcularHazardDistance(808e-9, 0.5, beam, 0.25);
  const d = limitSafeDiameter(eyeLimits(808e-9)[0], 0.5, 0.25);
  const [A, B, C] = [3e-4, 4e-5, 1e-6 - d * d];
  assertRel(n.distance, (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A), 1e-10, "quadratic root");
  assertRel(effectiveDiameterAt(beam, n.distance), d, 1e-12, "√(d_x d_y) = d there");
  // Hand: C_A = 10^0.216 = 1.644, E = 41.86 W/m², d ≈ √(8P/(πE)) = 0.1744 m, r ≈ 10.0 m.
  assertRel(n.distance, 9.9946, 1e-4, "pinned");
  // 10.6 µm, 10 W, 5 mm, 2 mrad, 10 s. Binding: the end of the 5.6×10³ t^0.25 piece at 10 s (995.8 W/m², aperture
  // 1.5 × 10^0.375 = 3.557 mm), just below the 1 kW/m² that follows: d = 0.15988 m, NOHD = (d − 5 mm)/2 mrad = 77.44 m.
  const co2 = nominalOcularHazardDistance(10.6e-6, 10, roundBeam(5e-3, 2e-3, "linear"), 10);
  const D = 1.5e-3 * Math.pow(10, 0.375);
  const qq = (5.6e3 * Math.pow(10, 0.25) * Math.PI * D * D) / (4 * 10 * 10);
  assertRel(co2.distance, (D * Math.sqrt(2 / -Math.log(1 - qq)) - 5e-3) / 2e-3, 1e-12, "corneal hand calculation");
  assertRel(co2.distance, 77.435, 1e-5, "pinned");
  assert.equal(co2.limiting, "cornealIr");
});

test("NOHD edge cases", () => {
  assert.equal(rangeToDiameter(roundBeam(2e-3, 0), 0.1), Infinity, "a beam that doesn't spread");
  assert.equal(rangeToDiameter(roundBeam(2e-3, 1e-3), 1e-3), 0, "already wider");
  const weak = nominalOcularHazardDistance(532e-9, 1e-5, roundBeam(2e-3, 1e-3), 0.25);
  assert.equal(weak.distance, 0);
  assert.equal(weak.limiting, null);
  assert.ok(Number.isNaN(nominalOcularHazardDistance(100e-9, 1, roundBeam(2e-3, 1e-3), 1).distance), "below 180 nm");
  assert.ok(Number.isNaN(rangeToDiameter(roundBeam(-1, 1e-3), 0.1)), "negative diameter");
});

test("optical density: log10(P / P_max)", () => {
  // 532 nm, 1 W, 2 mm, 0.25 s: the whole beam enters 7 mm, so P_max = E·π(3.5 mm)² = 0.9797 mW and OD = 3.009 (the
  // shared CW suite's 2.598 W/cm² over 2.546 mW/cm²).
  const od = requiredOpticalDensity(532e-9, 1, 2e-3, 0.25);
  const pMax = (E_VIS_025 * Math.PI * 49e-6) / 4 / -Math.expm1(-2 * 49 / 4);
  assertRel(od.od, Math.log10(1 / pMax), 1e-12, "hand");
  assertRel(od.od, 3.0089, 1e-4, "pinned");
  assert.equal(od.limiting, "retinalThermal");
  assert.equal(requiredOpticalDensity(532e-9, 1e-5, 2e-3, 0.25).od, 0, "no filter needed");
});

test("diffuse reflection: Lambertian irradiance, open field of view", () => {
  assertRel(lambertianIrradiance(1, 1), 1 / Math.PI, 1e-15, "ρP/(πr²)");
  // Point-like spot, 532 nm, 5 W reflected, 0.25 s: r = √(ρP/(πE)) = 0.2500 m.
  const point = diffuseHazardDistance(532e-9, 5, 0, 0.25);
  assertRel(point.distance, Math.sqrt(5 / (Math.PI * E_VIS_025)), 1e-12, "point source");
  // 0.5 W gives 0.0791 m, nearer than the eye focuses: assessed at 10 cm, where 0.5/(π·0.01) = 15.9 W/m² < 25.5, none (the
  // anterior-segment limit still binds within millimetres).
  assert.equal(diffuseHazardDistance(532e-9, 0.5, 0, 0.25).limits.find((l) => l.kind === "retinalThermal")?.distance, 0);
  // 1064 nm, 120 W reflected from a 5 mm spot, 10 s. Hand: α = 3.536 mm / r; E_max = 90 C_E 10^−0.25 with
  // C_E = α/α_min (T₂ = 12.5 s > 10 s), so 120/(πr²) = 119.29/r: r = 0.3202 m (α = 11 mrad).
  const ext = diffuseHazardDistance(1064e-9, 120, 5e-3, 10);
  const k = 90 * Math.pow(10, -0.25) * (5e-3 / Math.SQRT2) / 1.5e-3;
  assertRel(ext.distance, 120 / (Math.PI * k), 1e-9, "extended source");
  const at = diffuseExposure(1064e-9, 120, 5e-3, ext.distance, 10);
  assertRel(at.limits[0].ratio, 1, 1e-9, "ratio 1 at the diffuse NOHD");
  // 0.5 W: no retinal hazard from 10 cm on. Only the anterior eye's 2 × skin limit (Table 5 note d),
  // E = 2 · 1.1×10⁴ C_A 10^0.25 J/m² / 10 s = 19 563 W/m², is exceeded, within millimetres: below the point range
  // √(ρP/(πE)) = 2.85 mm, as the spot's peak exitance is 8ρP/(πd²) = 50 930 W/m². Hand: at r = 1.8604 mm, x = 8r²/d²
  // = 1.1076, eˣE₁(x) = 0.5560 (A&S Table 5.1), F = x(1 − x eˣE₁) = 0.4255, E = 45 983 · 0.4255 = 19 566 W/m².
  const weak = diffuseHazardDistance(1064e-9, 0.5, 5e-3, 10);
  const eAnterior = (2 * 1.1e4 * 5 * Math.pow(10, 0.25)) / 10;
  assert.equal(weak.limits.find((l) => l.kind === "retinalThermal")?.distance, 0);
  assert.equal(weak.limiting, "anteriorSegment");
  assertRel(weak.distance, 1.8604e-3, 1e-4, "1.86 mm");
  assertRel(lambertianSpotIrradiance(0.5, 5e-3, weak.distance), eAnterior, 1e-9, "E = limit at the distance");
  // Nearer than 10 cm the retinal ratio is the one at 10 cm; the anterior-segment one keeps rising.
  const near = diffuseExposure(1064e-9, 0.5, 5e-3, 0.05, 10);
  const nearPoint = diffuseExposure(1064e-9, 0.5, 5e-3, 0.1, 10);
  assert.equal(near.limits[0].ratio, nearPoint.limits[0].ratio);
  assert.ok(near.limits[1].ratio > 3.9 * nearPoint.limits[1].ratio);
  // A 50 mm spot: above α_max (100 mrad from 0.25 s) C_E ∝ α² like the irradiance, so the ratio is flat with range.
  assertRel(diffuseExposure(1064e-9, 0.5, 50e-3, 0.15, 10).limits[0].ratio, diffuseExposure(1064e-9, 0.5, 50e-3, 0.3, 10).limits[0].ratio, 1e-12, "plateau");
});

test("diffuse reflection below 700 nm: the anterior-segment limit of a large spot sets the hazard distance", () => {
  // Bug hunt 2026-12: 650 nm, 100 W reflected from a 50 mm spot (1/e²), 10 s. From 10 cm the spot subtends
  // 35.4 mm/0.1 m = 354 mrad > α_min, so ICNIRP 2013 Table 5 note d's anterior-segment limit applies:
  // 1.1×10⁴ t^0.25 J/m² (C_A = 1) / t = 1956.1 W/m² at 10 s. The page showed the limit exceeded at 10 cm (ratio 1.53)
  // but a hazard distance of 0, as that limit was left out of the distance search.
  // Independent on-axis irradiance of a Lambertian Gaussian spot (exitance M₀e^(−8s²/d²), M₀ = 8ρP/(πd²)):
  // E(r) = ∫ M(s) r²/(π(r² + s²)²) 2πs ds = M₀ r² ∫₀^∞ e^(−8u/d²)/(r² + u)² du (u = s²), Simpson in u.
  const rho = 100;
  const d = 50e-3;
  const E = (r: number) => {
    const U = (60 * d * d) / 8;
    const n = 20000;
    const h = U / n;
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const u = i * h;
      sum += (Math.exp((-8 * u) / (d * d)) / (r * r + u) ** 2) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
    }
    return ((8 * rho) / (Math.PI * d * d)) * r * r * sum * (h / 3);
  };
  const eMax = (1.1e4 * Math.pow(10, 0.25)) / 10;
  let lo = 0.01;
  let hi = 1;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (E(mid) > eMax) lo = mid;
    else hi = mid;
  }
  assertRel(hi, 0.1251, 1e-3, "hand: 0.1251 m");
  const haz = diffuseHazardDistance(650e-9, rho, d, 10);
  assertRel(haz.distance, hi, 1e-6, "diffuse hazard distance");
  assert.equal(haz.limiting, "anteriorSegment");
  // The same through the page's API (1000 W, ρ = 0.1, viewed from 10 cm): the ratio and the distance now agree.
  const s = schemas.find((x) => x.href === "/laser-safety/diffuse-reflection")!;
  const q = { power: 1e6, wavelength: 650, beamDiameter: 50, surfaceReflectance: 0.1, viewingDistance: 0.1, exposureTime: 10 };
  const p = parseInputs(s, new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])));
  assert.ok(p.ok);
  const out = runSchema(s, p.values).outputs;
  assert.ok((out.ratio as number) > 1, "exceeded at 10 cm");
  assertRel(out.hazardDistance as number, hi, 1e-6, "API hazardDistance");
  // A 1 mm spot subtends α_min at r_α = 0.707 mm/1.5 mrad = 0.4714 m: beyond it the spot is a point source and the
  // anterior-segment limit no longer applies, so its range ends there although 2000 W/(πr²) is still above the limit.
  const small = diffuseHazardDistance(650e-9, 2000, 1e-3, 10);
  assertRel(small.limits.find((l) => l.kind === "anteriorSegment")!.distance, 1e-3 / (Math.SQRT2 * 1.5e-3), 1e-12, "r_α");
  // A spot too small to exceed α_min even from 10 cm (0.2 mm: 1.41 mrad) has no anterior-segment limit, as before.
  assert.ok(!diffuseHazardDistance(650e-9, 2000, 0.2e-3, 10).limits.some((l) => l.kind === "anteriorSegment"));
});

test("Lambertian Gaussian spot: on-axis irradiance near and far", () => {
  // E = M₀ eˣE₂(x), M₀ = 8ρP/(πd²), x = 8r²/d². r = w = d/2: x = 2, 1 − 2e²E₁(2) = 1 − 2 · 0.3613286169 = 0.2773428
  // (A&S Table 5.1, E₁(2) = 0.04890051071).
  const d = 5e-3;
  const m0 = 8 / (Math.PI * d * d);
  assertRel(lambertianSpotIrradiance(1, d, d / 2) / m0, 1 - 2 * Math.exp(2) * 0.04890051071, 1e-9, "r = w");
  // r = 10 d: x = 800, F = 1 − 2/x + 6/x² − 24/x³ + 120/x⁴ = 0.99750933 of ρP/(πr²) (next term 2e-12).
  assertRel(lambertianSpotIrradiance(1, d, 10 * d) / lambertianIrradiance(1, 10 * d), 1 - 2 / 800 + 6 / 800 ** 2 - 24 / 800 ** 3 + 120 / 800 ** 4, 1e-11, "r = 10 d");
  // x = 1: F = 1 − e E₁(1) = 1 − 0.5963473623 (A&S Table 5.1).
  assertRel(lambertianSpotIrradiance(1, d, d / Math.sqrt(8)) / lambertianIrradiance(1, d / Math.sqrt(8)), 0.4036526377, 1e-9, "x = 1");
  // Edges: contact gives the peak exitance, a point spot gives ρP/(πr²), and the series meets 1 − x eˣE₁ at x = 50.
  assertRel(lambertianSpotIrradiance(1, d, 0), m0, 1e-15, "r = 0");
  assertRel(lambertianSpotIrradiance(1, 0, 0.3), lambertianIrradiance(1, 0.3), 1e-15, "d = 0");
  const r50 = Math.sqrt(50 / 8) * d;
  assertRel(lambertianSpotIrradiance(1, d, r50 * (1 - 1e-12)), lambertianSpotIrradiance(1, d, r50 * (1 + 1e-12)), 1e-10, "x = 50");
  assert.ok(Number.isNaN(lambertianSpotIrradiance(1, 0, 0)));
});

test("uniform-irradiance limit", () => {
  const thermal = eyeLimits(532e-9)[0];
  assertRel(limitMaxIrradiance(thermal, 0.25), E_VIS_025, 1e-12, "18 t^−0.25");
  // From 10 s: 10 W/m², below the 18 × 10^−0.25 = 10.12 W/m² just before.
  assert.equal(limitMaxIrradiance(thermal, 100), 10);
  assertRel(limitMaxIrradiance(thermal, 10), Math.min(10, exposureLimit(thermal, 9.999999) / 9.999999), 1e-6, "joint");
});

test("OD with ICNIRP Table 5 note c: a beam under 1 mm for under 0.35 s counts by its peak", () => {
  // 10 W at 10.6 µm in a 0.2 mm spot, 0.25 s: the peak radiant exposure 8Pt/(πd²) = 1.59 × 10⁸ J/m² against
  // 5.6 × 10³ t^0.25 = 3.96 × 10³ J/m² (Table 5): OD 4.604. The 1 mm average gives 2.905.
  const peak = (8 * 10 * 0.25) / (Math.PI * 4e-8);
  assertRel(requiredOpticalDensity(10.6e-6, 10, 0.2e-3, 0.25).od, Math.log10(peak / (5.6e3 * Math.pow(0.25, 0.25))), 1e-9, "note c");
  // OD over the plain 1 mm average, for comparison (a single cornea limit at these wavelengths).
  const odAveraged = (lambda: number, P: number, d: number, t: number) =>
    Math.log10(P / limitMaxPower({ ...eyeLimits(lambda)[0], apertures: averagedOnly(eyeLimits(lambda)[0].apertures) }, d, t));
  assertRel(odAveraged(10.6e-6, 10, 0.2e-3, 0.25), 2.9051770981, 1e-9, "aperture average");
  // From 0.35 s the exposures up to t still include those below it: at 0.5 s the peak at 0.35 s binds,
  // 8Pt/(πd²) against 5.6×10³·0.35^0.25 J/m² at t = 0.35 s, so the OD doesn't drop with a longer exposure.
  const od05 = requiredOpticalDensity(10.6e-6, 10, 0.2e-3, 0.5).od;
  assertRel(od05, Math.log10((8 * 10 * 0.35) / (Math.PI * 4e-8) / (5.6e3 * Math.pow(0.35, 0.25))), 1e-9, "0.5 s");
  assert.ok(od05 > requiredOpticalDensity(10.6e-6, 10, 0.2e-3, 0.25).od);
  // A 2 mm beam (1/e 1.41 mm) is averaged.
  assertRel(requiredOpticalDensity(10.6e-6, 10, 2e-3, 0.25).od, odAveraged(10.6e-6, 10, 2e-3, 0.25), 1e-12, "2 mm");
  // The 1 mm is the 1/e diameter (ICNIRP p. 288): a 1.2 mm 1/e² beam (d₆₃ 0.85 mm) counts by its peak, raised over the
  // 1 mm average by 2(D/d)²/(1 − exp(−2D²/d²)) = 1.3889/0.7512 = 1.849 (OD + 0.267); a 1.5 mm one (d₆₃ 1.06 mm) doesn't.
  const od12 = requiredOpticalDensity(1550e-9, 1, 1.2e-3, 0.25).od;
  assertRel(od12 - odAveraged(1550e-9, 1, 1.2e-3, 0.25), Math.log10(2 / 1.44 / (1 - Math.exp(-2 / 1.44))), 1e-9, "d₆₃ < 1 mm");
  assertRel(requiredOpticalDensity(1550e-9, 1, 1.5e-3, 0.25).od, odAveraged(1550e-9, 1, 1.5e-3, 0.25), 1e-12, "1.5 mm");
});

test("Safe diameter with Table 5 note c: the peak below the 1/e edge of 1 mm", () => {
  // 10.6 µm, 0.25 s, H = 5.6×10³·0.25^0.25 = 3.96 kJ/m². 5 mW: the peak is within H from d_pk = √(8Pt/(πH)) = 0.897 mm,
  // below the edge √2 mm, so that is the safe diameter.
  const ir = eyeLimits(10.6e-6)[0];
  const H = 5.6e3 * Math.pow(0.25, 0.25);
  assertRel(limitSafeDiameter(ir, 5e-3, 0.25), Math.sqrt((8 * 5e-3 * 0.25) / (Math.PI * H)), 1e-12, "5 mW: 0.897 mm");
  // 15 mW: d_pk = 1.55 mm is past the edge, where the 1 mm average holds from 1.06 mm; so safe from the edge, √2 mm.
  assertRel(limitSafeDiameter(ir, 15e-3, 0.25), Math.SQRT2 * 1e-3, 1e-12, "15 mW: the edge");
  // 20 mW: d_pk 1.79 mm; the average needs 1 − exp(−2D²/d²) ≤ H·π(1 mm)²/(4Pt) = 0.622, d ≥ 1.434 mm > the edge.
  const q = (H * Math.PI * 1e-6) / (4 * 20e-3 * 0.25);
  assertRel(limitSafeDiameter(ir, 20e-3, 0.25), 1e-3 * Math.sqrt(-2 / Math.log1p(-q)), 1e-12, "20 mW: averaged");
  // The inverse of limitMaxPower in each case.
  for (const P of [5e-3, 15e-3, 20e-3, 1]) {
    const d = limitSafeDiameter(ir, P, 0.25);
    assert.ok(limitMaxPower(ir, d, 0.25) >= P * (1 - 1e-9), `${P} W at ${d} m is within`);
    assert.ok(limitMaxPower(ir, d * (1 - 1e-6), 0.25) < P, `${P} W just below ${d} m is not`);
  }
});

test("NOHD and OD warn when t is shorter than ICNIRP's unintended-viewing time (bug hunt 2026-12)", () => {
  const run = (href: string, q: Record<string, number | string>) => {
    const s = schemas.find((x) => x.href === href)!;
    const p = parseInputs(s, new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])));
    assert.ok(p.ok);
    return runSchema(s, p.values);
  };
  const short = /assesses unintended viewing at this wavelength over 10 s/;
  // 1064 nm, 1 W, 2 mm 1/e², 1 mrad, Gaussian growth. ICNIRP 2013 Table 5 (C_A = 5, C_C = 1): 90 t^0.75 J/m² up to 10 s,
  // 0.25 s → 127.3 W/m²; 10 C_A C_C = 50 W/m² from 10 s. Far field, 7 mm aperture: P(1 − exp(−2D²/d²)) = E π D²/4,
  // d² = a² + (rφ)², so r = √(−2D²/ln(1 − EπD²/(4P)) − a²)/φ.
  const r = (E: number) => Math.sqrt((-2 * 49e-6) / Math.log(1 - (E * Math.PI * 49e-6) / 4) - 4e-6) / 1e-3;
  const q = { power: 1000, wavelength: 1064, beamDia: 2, divergence: 1 };
  const at025 = run("/laser-safety/nohd", { ...q, exposure: 0.25 });
  const at10 = run("/laser-safety/nohd", { ...q, exposure: 10 });
  assertRel(at025.outputs.nohd as number, r((90 * Math.pow(0.25, 0.75)) / 0.25), 1e-6, "0.25 s: 141.3 m");
  assertRel(at10.outputs.nohd as number, r(50), 1e-6, "10 s: 225.6 m");
  assert.ok(at025.warnings.some((w) => short.test(w)), "0.25 s at 1064 nm: 1.6× short, so warned");
  assert.ok(!at10.warnings.some((w) => short.test(w)), "10 s: no warning");
  assert.ok(!run("/laser-safety/nohd", { ...q, wavelength: 532, exposure: 0.25 }).warnings.some((w) => /unintended/.test(w)), "visible 0.25 s");
  assert.ok(run("/laser-safety/optical-density", { wavelength: 1064, power: 1000, beamDiam: 3, exposure: 0.25 }).warnings.some((w) => short.test(w)), "OD");
  // Outside 400–1400 nm ICNIRP gives no number (it asks for the longest anticipated exposure): the time is credited to
  // this site, 10 s above 1400 nm and a conservative 30 000 s below 400 nm.
  const ir = run("/laser-safety/optical-density", { wavelength: 1550, power: 1000, beamDiam: 3, exposure: 1 }).warnings;
  assert.ok(ir.some((w) => /above 1400 nm this site uses 10 s.*the 1 s entered is shorter/.test(w)), "OD 1550 nm");
  assert.ok(!ir.some((w) => /assesses/.test(w)), "1550 nm: not attributed to ICNIRP");
  const uv = run("/laser-safety/nohd", { ...q, wavelength: 355, exposure: 10 }).warnings;
  assert.ok(uv.some((w) => /below 400 nm this site assumes 30000 s.*conservative.*the 10 s entered is shorter/.test(w)), "355 nm");
  assert.ok(!uv.some((w) => /assesses/.test(w)), "355 nm: not attributed to ICNIRP");
  assert.ok(!run("/laser-safety/optical-density", { wavelength: 1064, power: 1000, beamDiam: 3, exposure: 10 }).warnings.some((w) => /unintended/.test(w)), "OD 10 s");
});
