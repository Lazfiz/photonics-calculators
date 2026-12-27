import test from "node:test";
import assert from "node:assert/strict";

import {
  aelEnergy, classAels, classifyCw, cwClassLimit, escapingBeam, exposureLimitEnergy, timeBase,
} from "../src/physics/laser-safety/laser-classes";
import { stricterIecUv } from "../src/physics/laser-safety/iec-uv-note";

// Tabulated values: IEC 60825-1:1993+A1:1997+A2:2001, Tables 1 (Class 1), 2 (Class 2), 3 (Class 3R), 4 (Class 3B),
// 4.3 e) (time bases); unchanged in IEC 60825-1:2014 for CW below 1250 nm and for Class 3B (K. Schulmeister, "The new
// edition of the international laser product safety standard IEC 60825-1", white paper, Seibersdorf Laboratories,
// 2017). Retinal and corneal limits: ICNIRP, Health Phys. 105(3), 271–295 (2013), doi:10.1097/HP.0b013e3182983fd4,
// Tables 3, 5, 8. 1250–1400 nm: Schulmeister 2017 (Class 3B cap, 1310 nm crossover) and "The European Amendment A11:2021
// to EN 60825-1" (white paper, 2022; skin AEL 0.1 W from 0.35 s).

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

const nm = (x: number) => x * 1e-9;
const A7 = Math.PI * 3.5e-3 * 3.5e-3; // m², 7 mm stop
const A1 = Math.PI * 0.5e-3 * 0.5e-3; // m², 1 mm stop
const A35 = Math.PI * 1.75e-3 * 1.75e-3; // m², 3.5 mm stop

test("Class 1 CW, point source, 100 s: the MPE times the stop area", () => {
  // 400–700 nm: 10 W/m² over 7 mm = 0.385 mW (IEC: 3.9×10⁻⁴ W).
  const vis = cwClassLimit("1", nm(633), 0);
  assertRel(vis.power, 10 * A7, 1e-12, "633 nm");
  assertRel(vis.power, 3.9e-4, 0.02, "633 nm vs IEC");
  assert.equal(vis.limiting, "retinalThermal");
  assert.equal(vis.timeBase, 100);
  // 450 nm: photochemical 100 C_B J/m² over 10–100 s, C_B = 1: 3.85×10⁻⁵ W (IEC: 3.9×10⁻³ C₃ J over 100 s).
  const blue = cwClassLimit("1", nm(450), 0);
  assertRel(blue.power, (100 * A7) / 100, 1e-12, "450 nm");
  assert.equal(blue.limiting, "retinalPhotochemical");
  // 532 nm: C_B = 10^(0.02·82) = 43.7, so the thermal 0.385 mW is lower.
  assert.equal(cwClassLimit("1", nm(532), 0).limiting, "retinalThermal");
  // 905 nm: × C₄ = 10^(0.002·205) = 2.570 (IEC: 3.9×10⁻⁴ C₄ W = 1.0 mW).
  assertRel(cwClassLimit("1", nm(905), 0).power, 10 * Math.pow(10, 0.41) * A7, 1e-12, "905 nm");
  // 1064 nm: C₄ = 5, C₇ = 1: 1.92 mW (IEC 1.95 mW).
  assertRel(cwClassLimit("1", nm(1064), 0).power, 50 * A7, 1e-12, "1064 nm");
  // 1550 nm and 10.6 µm: 10³ W/m² over 3.5 mm = 9.62 mW (IEC: 1.0×10⁻² W).
  assertRel(cwClassLimit("1", nm(1550), 0).power, 1e3 * A35, 1e-12, "1550 nm");
  assertRel(cwClassLimit("1", nm(10600), 0).power, 1e3 * A35, 1e-12, "10.6 µm");
  assertRel(cwClassLimit("1", nm(1550), 0).power, 1e-2, 0.04, "1550 nm vs IEC");
});

test("Class 1 UV: IEC's own values over a 1 mm stop, 30 000 s", () => {
  // 315–400 nm, 10³ – 3×10⁴ s: 7.9×10⁻⁶ W (10 W/m² × 7.85×10⁻⁷ m²).
  const r = cwClassLimit("1", nm(355), 0);
  assertRel(r.power, 10 * A1, 1e-12, "355 nm");
  assertRel(r.power, 7.9e-6, 0.01, "355 nm vs IEC");
  assert.equal(r.timeBase, 3e4);
  // 180–302.5 nm: 30 J/m² over 30 000 s.
  assertRel(cwClassLimit("1", nm(250), 0).power, (30 * A1) / 3e4, 1e-12, "250 nm");
  // 302.5–315 nm beyond T₁: C₂ = 10^(0.2(λ − 295)) J/m² = 10³ J/m² at 310 nm.
  assertRel(cwClassLimit("1", nm(310), 0).power, (1e3 * A1) / 3e4, 1e-12, "310 nm");
  // 315–400 nm, 10–10³ s: 7.9×10⁻³ J (10⁴ J/m² over 1 mm).
  assertRel(aelEnergy("1", nm(355), 100).energy, 7.9e-3, 0.01, "355 nm, 100 s");
});

test("1250–1400 nm: the Class 3B cap and the EU A11 skin AEL", () => {
  // 1310 nm: C₇ = 8 + 10^(0.04·60) = 259.2; 10 C₄ C₇ W/m² over 7 mm = 0.499 W, where the 0.5 W cap starts to bind
  // (Schulmeister 2017: "the wavelength where the new retinal thermal AEL for Class 1 reaches 0,5 Watt is at 1310 nm").
  const at1310 = cwClassLimit("1", nm(1310), 0);
  assertRel(at1310.power, 10 * 5 * (8 + Math.pow(10, 2.4)) * A7, 1e-12, "1310 nm");
  assert.equal(at1310.limiting, "retinalThermal");
  const at1350 = cwClassLimit("1", nm(1350), 0);
  assert.equal(at1350.power, 0.5);
  assert.equal(at1350.limiting, "class3B");
  // A11: the skin limit through the corneal stop. Just below 0.35 s (1 mm): 1.1×10⁴·5·0.35^0.25 J/m² × A₁ / 0.35 s
  // = 0.0949 W, below the tabulated 0.1 W from 0.35 s (A11 lists 4.3×10⁻² t^0.25 J below 0.35 s: 0.0945 W there).
  const a11 = cwClassLimit("1", nm(1350), 0, { euA11: true });
  assertRel(a11.power, (1.1e4 * 5 * Math.pow(0.35, 0.25) * A1) / 0.35, 1e-9, "A11");
  assert.equal(a11.limiting, "skinA11");
  // No anterior-segment limit of ICNIRP's in the class AELs.
  assert.ok(classAels("1", nm(1300)).every((l) => (l.kind as string) !== "anteriorSegment"));
});

// Class 3B AEL, IEC 60825-1:2014 Table 8 (the same as the 2001 edition's Table 4): 0.5 W from 0.25 s, 0.125 J below it at
// 1400 nm – 1 mm. The cap on Classes 1 and 3R: notes to Tables 3, 4, 6 and 7 at 1250–1400 nm, clause 5.3 f elsewhere
// (docs/audit/review-2026-12-physics.md, D1).
test("Classes 1 and 3R are capped at the Class 3B AEL at every wavelength", () => {
  const large = { alpha: 100e-3 };
  const beam = { d: 1e-3, phi: 1e-3 };
  for (const l of [1200, 1240]) {
    for (const cls of ["1", "3R"] as const) {
      const limit = cwClassLimit(cls, nm(l), 0, large);
      assertRel(limit.power, 0.5, 1e-12, `${l} nm, Class ${cls}`);
      assert.equal(limit.limiting, "class3B");
    }
    // Uncapped, 600 mW came out as 3R at 1200 nm and as Class 1 at 1240 nm.
    assert.equal(classifyCw(nm(l), 0.6, beam, large).laserClass, "4");
    assert.equal(classifyCw(nm(l), 0.45, beam, large).laserClass, "1");
  }
  // Below 0.5 W the retinal limit still decides: 1064 nm, 100 mrad.
  assert.equal(cwClassLimit("3R", nm(1064), 0, large).limiting, "retinalThermal");
  // A single emission above 0.1 mm: 5.6×10³ t^0.25 J/m² over 11 mm would be 0.299 J at 0.1 s; Class 3B allows 0.125 J.
  assertRel(aelEnergy("1", 500e-6, 0.1).energy, 0.125, 1e-12, "500 µm, 0.1 s");
  // No wavelength, source size or duration puts Class 1 or 3R above Class 3B.
  for (const l of [200, 305, 350, 532, 800, 905, 1064, 1160, 1249, 1310, 1550, 10600, 5e5]) {
    for (const alpha of [1.5e-3, 15e-3, 100e-3]) {
      for (const t of [1e-9, 1e-5, 1e-2, 0.25, 1, 10, 3e4]) {
        const most = aelEnergy("3B", nm(l), t, { alpha }).energy * (1 + 1e-9);
        for (const cls of ["1", "3R"] as const) assert.ok(!(aelEnergy(cls, nm(l), t, { alpha }).energy > most), `${cls}, ${l} nm, ${alpha}, ${t} s`);
      }
    }
  }
});

test("Classes 2, 3R and 3B", () => {
  // Class 2: C₆ × 1 mW from 0.25 s; C₆ = α/1.5 mrad = 10 at 15 mrad.
  assert.equal(cwClassLimit("2", nm(633), 0).power, 1e-3);
  assertRel(cwClassLimit("2", nm(633), 0, { alpha: 15e-3 }).power, 1e-2, 1e-12, "C₆ = 10");
  assert.equal(cwClassLimit("2", nm(633), 0).timeBase, 0.25);
  assert.ok(Number.isNaN(cwClassLimit("2", nm(1550), 0).power), "no Class 2 outside 400–700 nm");
  // Class 3R: 5 mW visible; 5 × Class 1 elsewhere (1550 nm: IEC 5.0×10⁻² W); below 302.5 nm Table 6 gives 150 J/m² over 1 mm.
  assertRel(cwClassLimit("3R", nm(633), 0).power, 5e-3, 1e-12, "3R visible");
  assertRel(cwClassLimit("3R", nm(1550), 0).power, 5e3 * A35, 1e-12, "3R 1550 nm");
  assert.equal(timeBase("3R", nm(1550)), 100);
  assertRel(aelEnergy("3R", nm(250), 1).energy, 150 * A1, 1e-12, "3R 250 nm");
  assertRel(cwClassLimit("3R", nm(250), 0).power, (150 * A1) / 3e4, 1e-12, "3R 250 nm, CW over 30 000 s");
  assert.equal(classifyCw(nm(266), 2e-9, { d: 1e-3, phi: 1e-3 }).laserClass, "3R", "2 nW: Class 1 ends at 0.9 nW");
  // Class 3B, CW: 0.5 W from 315 nm, 1.5 mW below 302.5 nm, 5×10⁻⁵ C₂ W between (50 mW at 310 nm).
  assertRel(cwClassLimit("3B", nm(1064), 0).power, 0.5, 1e-12, "3B");
  assertRel(cwClassLimit("3B", nm(250), 0).power, 1.5e-3, 1e-12, "3B UV-C");
  assertRel(cwClassLimit("3B", nm(310), 0).power, 5e-2, 1e-12, "3B 310 nm");
  // Its stops (Table 10): 1 mm in the UV, 7 mm at 400–1400 nm, 1 → 3.5 mm to 0.1 mm, 11 mm above.
  for (const [l, t, mm] of [[250, 1, 1], [355, 1, 1], [633, 1, 7], [1550, 0.1, 1], [1550, 1, 1.5], [10600, 100, 3.5], [119e3, 1, 11]]) {
    assertRel(aelEnergy("3B", nm(l), t).stop, mm * 1e-3, 1e-12, `3B stop, ${l} nm, ${t} s`);
    assertRel(aelEnergy("3B", nm(l), t).energy, l < 302.5 ? 1.5e-3 * t : t < 0.25 ? 0.125 : 0.5 * t, 1e-12, `3B energy, ${l} nm, ${t} s`);
  }
  // 119 µm, 20 mm beam: 11 mm takes 1 − exp(−2·121/400) = 45.4 % of it, so 1.5 W is Class 4 (7 mm would pass 0.33 W).
  assert.equal(classifyCw(nm(119e3), 1.5, { d: 20e-3, phi: 0 }).laserClass, "4");
  assert.equal(classifyCw(nm(119e3), 1.05, { d: 20e-3, phi: 0 }).laserClass, "3B");
  // Class 3B, one pulse: 0.03 J visible, 0.03 C₄ J at 700–1050 nm, 0.15 J at 1050–1400 nm.
  assertRel(aelEnergy("3B", nm(532), 1e-8).energy, 0.03, 1e-12, "3B pulse 532 nm");
  assertRel(aelEnergy("3B", nm(905), 1e-7).energy, 0.03 * Math.pow(10, 0.41), 1e-12, "3B pulse 905 nm");
  assertRel(aelEnergy("3B", nm(1064), 1e-3).energy, 0.15, 1e-12, "3B pulse 1064 nm");
  // 905 nm: 0.03 C₄ J holds up to 0.06 C₄ = 0.154 s, so at 0.1 s it is still 0.077 J (not 0.5 W × 0.1 s).
  assertRel(aelEnergy("3B", nm(905), 0.1).energy, 0.03 * Math.pow(10, 0.41), 1e-12, "3B 905 nm, 0.1 s");
});

test("exactly 700 nm counts as infrared (IEC 60825-1:2014, Table 9, note 4: a range holds its lower end only)", () => {
  const beam = { d: 1e-3, phi: 1e-3 };
  assert.deepEqual([699.9, 700, 700.1].map((l) => classifyCw(nm(l), 1e-3, beam).laserClass), ["2", "3R", "3R"]);
  assert.ok(Number.isNaN(cwClassLimit("2", nm(700), 0).power), "no Class 2 at 700 nm");
  // Class 3R: 5 × Class 1 over 100 s, 5 × 10 W/m² × A₇ = 1.92 mW (Table 6: 2.0 mW); just below 700 nm 5 mW.
  assertRel(cwClassLimit("3R", nm(700), 0).power, 50 * A7, 1e-12, "3R at 700 nm");
  assert.equal(timeBase("3R", nm(700)), 100);
  assert.equal(classifyCw(nm(400), 1e-3, beam).laserClass, "2", "400 nm is in the range");
});

test("time bases (IEC 60825-1 4.3 e)", () => {
  assert.equal(timeBase("2", nm(633)), 0.25);
  assert.equal(timeBase("3R", nm(633)), 0.25);
  assert.equal(timeBase("1", nm(633)), 100);
  assert.equal(timeBase("1", nm(633), { longTermViewing: true }), 3e4);
  // "less than or equal to 400 nm": 30 000 s for Class 1 at 400 nm, but 0.25 s for Class 2 (400–700 nm).
  assert.equal(timeBase("1", nm(400)), 3e4);
  assert.equal(timeBase("2", nm(400)), 0.25);
});

test("MPE through its aperture against the Class 1 AEL", () => {
  // 633 nm, 0.25 s: 18 t^0.75 J/m² over 7 mm for both (the AEL is built from it).
  const mpe = exposureLimitEnergy(nm(633), 0.25);
  assertRel(mpe.energy, 18 * Math.pow(0.25, 0.75) * A7, 1e-12, "633 nm MPE");
  assertRel(aelEnergy("1", nm(633), 0.25).energy, mpe.energy, 1e-12, "AEL = MPE × area");
  // 355 nm, 100 s: ICNIRP 10⁴ J/m² over 3.5 mm; IEC 10⁴ J/m² over 1 mm (12.25× less energy).
  assertRel(exposureLimitEnergy(nm(355), 100).energy, 1e4 * A35, 1e-12, "355 nm MPE");
  assertRel(exposureLimitEnergy(nm(355), 100).energy / aelEnergy("1", nm(355), 100).energy, 12.25, 1e-12, "UV stops");
  // 1350 nm, 100 s: ICNIRP's anterior-segment limit, 2 × 2×10³ C_A W/m² over 3.5 mm = 19.2 J; the class cap is 50 J.
  assertRel(exposureLimitEnergy(nm(1350), 100).energy, 2 * 2e3 * 5 * 100 * A35, 1e-12, "1350 nm MPE");
  assert.equal(exposureLimitEnergy(nm(1350), 100).kind, "anteriorSegment");
  assertRel(aelEnergy("1", nm(1350), 100).energy, 50, 1e-12, "1350 nm AEL");
});

test("Class 1, one pulse: 2×10⁻³ J/m² over 7 mm below 5 µs (ICNIRP 2013)", () => {
  // 7.7×10⁻⁸ J, the IEC 60825-1:2014 value (the 2001 edition had 2×10⁻⁷ J up to 18 µs).
  const e = aelEnergy("1", nm(532), 1e-8);
  assertRel(e.energy, 2e-3 * A7, 1e-12, "10 ns");
  assert.equal(e.stop, 7e-3);
});

test("classification of CW beams", () => {
  const pointer = { d: 1e-3, phi: 1e-3 };
  assert.equal(classifyCw(nm(532), 0.3e-3, pointer).laserClass, "1");
  assert.equal(classifyCw(nm(532), 0.9e-3, pointer).laserClass, "2");
  assert.equal(classifyCw(nm(532), 5e-3, pointer).laserClass, "3R", "5 mW is within 5 × 1 mW");
  assert.equal(classifyCw(nm(532), 5.01e-3, pointer).laserClass, "3B");
  assert.equal(classifyCw(nm(532), 0.6, pointer).laserClass, "4");
  // 1 mW at 633 nm in a 20 mm collimated beam: Condition 3 (7 mm at 100 mm) passes 1 − e^(−0.245) = 21.7 %, within
  // Class 1; a 50 mm stop at 2 m takes it all, above Class 1 and within 3B: Class 1M. Without telescopes: Class 1.
  const wide = { d: 20e-3, phi: 0.1e-3 };
  assert.equal(classifyCw(nm(633), 1e-3, wide).laserClass, "1M");
  assert.equal(classifyCw(nm(633), 1e-3, wide, { condition1: false }).laserClass, "1");
  // 1350 nm, 0.3 W: Class 1 under IEC 60825-1:2014; above the A11 skin AEL in the EU, then 3R's caps too: 3B.
  assert.equal(classifyCw(nm(1350), 0.3, pointer).laserClass, "1");
  assert.equal(classifyCw(nm(1350), 0.3, pointer, { euA11: true }).laserClass, "3B");
  // 1550 nm, 30 mW: above 9.62 mW, within 48.1 mW.
  assert.equal(classifyCw(nm(1550), 30e-3, pointer).laserClass, "3R");
  // A beam wider than the stop: 20 mW at 1550 nm in a 10 mm beam puts 21.7 % through 3.5 mm (100 s), 4.3 mW, but all of it
  // through a telescope's 24.5 mm: Class 1M, and Class 1 without telescopes.
  assert.equal(classifyCw(nm(1550), 20e-3, { d: 10e-3, phi: 0 }).laserClass, "1M");
  assert.equal(classifyCw(nm(1550), 20e-3, { d: 10e-3, phi: 0 }, { condition1: false }).laserClass, "1");
  // A diverging beam (0.1 mm, 100 mrad) is 10.0 mm wide at the Condition 3 stop, 100 mm out: 21.7 % of it through
  // 3.5 mm, so Class 1 allows 9.62 mW / 0.217 = 44.3 mW; 50 mW is 3R.
  const fibre = classifyCw(nm(1550), 50e-3, { d: 0.1e-3, phi: 0.1 });
  assertRel(fibre.diameter3, Math.hypot(0.1e-3, 0.01), 1e-12, "diameter at 100 mm");
  assertRel(fibre.checks[0].condition3.power, (1e3 * A35) / -Math.expm1((-2 * 3.5e-3 * 3.5e-3) / (0.1e-3 ** 2 + 1e-4)), 1e-9, "Class 1 power");
  assert.equal(fibre.laserClass, "3R");
  // Edge: zero power is Class 1; negative power or outside 180 nm – 1 mm has no class.
  assert.equal(classifyCw(nm(1064), 0, pointer).laserClass, "1");
  assert.equal(classifyCw(nm(1064), -1, pointer).laserClass, null);
  assert.equal(classifyCw(nm(150), 1e-3, pointer).laserClass, null);
});

test("Escaping beam: a beam clipped by the opening is classed no wider than it", () => {
  // 5 W at 1064 nm, 50 mm beam, 3 mm opening: 5(1 − exp(−2·9/2500)) = 35.87 mW, all of it within 3 mm, so all of it
  // passes the 7 mm stop: above 3R (5 × 1.92 mW), within 0.5 W: 3B. Classed at the full 50 mm, only 3.8 % would pass
  // the 7 mm stop and it came out 1M.
  const e = escapingBeam(5, 50e-3, 3e-3, 0);
  assertRel(e.power, 5 * -Math.expm1(-18 / 2500), 1e-12, "power through the opening");
  assert.equal(e.d, 3e-3);
  assert.equal(classifyCw(nm(1064), e.power, { d: e.d, phi: 1e-3 }).laserClass, "3B");
  assert.equal(classifyCw(nm(1064), e.power, { d: 50e-3, phi: 1e-3 }).laserClass, "1M");
  // A window of OD 2 scales the power; a beam narrower than the opening keeps its size.
  assertRel(escapingBeam(1, 2e-3, 5e-3, 2).power, 1e-2 * -Math.expm1(-2 * 25 / 4), 1e-12, "OD 2");
  assert.equal(escapingBeam(1, 2e-3, 5e-3, 2).d, 2e-3);
  // Edge: a closed opening passes nothing; invalid inputs give NaN.
  assert.equal(escapingBeam(5, 50e-3, 0, 0).power, 0);
  assert.ok(Number.isNaN(escapingBeam(5, 0, 3e-3, 0).power));
});

test("A11 skin AEL through the corneal stop: within 4 % of the white paper's rounded table (recheck 2026-11-16)", () => {
  // K. Schulmeister, "White Paper: The European Amendment A11:2021 to EN 60825-1", Seibersdorf Laboratories, v2c (2022),
  // §4: "the aperture diameter equals 1 mm for emission durations up to 0,35 seconds and then increases to 3,5 mm at
  // emission durations of 10 seconds and above"; table: 7.9×10⁻⁴ J at 1 ns–100 ns, 4.3×10⁻² t^0.25 J to 0.35 s, then
  // 0.1 W (0.096 W rounded up). Closed forms: 1.1×10⁴·C_A·t^0.25 J/m² (ICNIRP 2013 Table 7, C_A = 5) × the stop area.
  const eu = { euA11: true, alpha: 1.5e-3 };
  // Sub-0.35 s, 0.1 s at 1350 nm: 5.5×10⁴·0.1^0.25 × π(0.5 mm)² = 2.4291e-2 J through 1 mm (table: 2.42e-2 J).
  const short = aelEnergy("1", nm(1350), 0.1, eu);
  assert.equal(short.kind, "skinA11");
  assert.equal(short.stop, 1e-3);
  assertRel(short.energy, 5.5e4 * Math.pow(0.1, 0.25) * A1, 1e-12, "0.1 s");
  assertRel(short.energy, 4.3e-2 * Math.pow(0.1, 0.25), 0.01, "0.1 s, table");
  assertRel(aelEnergy("1", nm(1350), 1e-8, eu).energy, 7.9e-4, 0.01, "10 ns, table");
  // One 1 s emission: through 1.5·1^0.375 = 1.5 mm, 5.5×10⁴ × π(0.75 mm)² = 0.097193 J (table: 0.1 W × 1 s). Through
  // ICNIRP's 3.5 mm skin aperture it would be 0.529 J, 5.4× more, and would not cap IEC's 0.5 J.
  const one = aelEnergy("1", nm(1310), 1, eu);
  assert.equal(one.kind, "skinA11");
  assertRel(one.stop, 1.5e-3, 1e-12, "1 s stop");
  assertRel(one.energy, 5.5e4 * Math.PI * 0.75e-3 * 0.75e-3, 1e-12, "1 s");
  assertRel(one.energy, 0.1, 0.03, "1 s, table");
  assert.ok(5.5e4 * A35 / one.energy > 5.4);
  // C_A = 5 across 1250–1400 nm, so the CW cap (least at 0.35 s through 1 mm, 5.5×10⁴·0.35^−0.75 W/m² × π(0.5 mm)²
  // = 94.93 mW) is the same at 1310 and 1390 nm; below 1250 nm A11 adds nothing.
  const cw = (λnm: number, euA11: boolean) => cwClassLimit("1", nm(λnm), 0, { euA11, alpha: 1.5e-3 }).power;
  assertRel(cw(1310, true), 5.5e4 * Math.pow(0.35, -0.75) * A1, 1e-9, "1310 nm");
  assertRel(cw(1390, true), cw(1310, true), 1e-12, "1390 nm");
  assert.equal(cw(1200, true), cw(1200, false));
});

test("where IEC's ultraviolet limit is stricter than ICNIRP's", () => {
  // 308 nm, 10 s: C₂ = 10^(0.2·13) = 398.1 J/m² (Trinity College Dublin laser guide 2017, p. 64: 39.81 W/m², 0.031 mW)
  // against ICNIRP's 630 J/m²; through 1 mm, not 3.5 mm.
  const uvb = stricterIecUv(nm(308), 10);
  assertRel(uvb?.radiantExposure ?? NaN, 398.107, 1e-5, "308 nm, J/m²");
  assertRel(uvb?.power ?? NaN, 39.8107 * A1, 1e-5, "308 nm, W");
  assertRel(uvb?.power ?? NaN, 0.031e-3, 0.02, "308 nm, printed");
  assert.equal(uvb?.stop, 1e-3);
  // 254 and 355 nm, 10 s: the same exposure (30 and 10⁴ J/m²), so only the stop differs.
  for (const [λ, H] of [[254, 30], [355, 1e4]]) {
    const r = stricterIecUv(nm(λ), 10);
    assert.equal(r?.radiantExposure, null, `${λ} nm`);
    assertRel(r?.power ?? NaN, (H / 10) * A1, 1e-9, `${λ} nm, W`);
  }
  // Equal for a short pulse (5.6×10³ t^0.25 over 1 mm in both), and no note outside the ultraviolet.
  assert.equal(stricterIecUv(nm(355), 1e-8), null);
  // 355 nm, 30 000 s: the exposure limit stays 10⁴ J/m² (IEC 60825-1:2014, Table A.1), though the Class 1 AEL allows 10 W/m².
  assertRel(stricterIecUv(nm(355), 3e4)?.power ?? NaN, (1e4 / 3e4) * A1, 1e-9, "355 nm, 30 000 s");
  for (const λ of [170, 400, 532, 1550]) assert.equal(stricterIecUv(nm(λ), 10), null, `${λ} nm`);
  // The Class 1 AEL up to 10³ s is this limit over the same 1 mm: the two modules agree wherever a note is shown.
  for (const λ of [250, 302.2, 302.5, 305, 310.4, 314.9, 316, 355, 399]) for (const t of [1e-6, 0.1, 1, 9, 10, 300, 1000]) {
    const r = stricterIecUv(nm(λ), t);
    if (r?.power) assertRel(r.power * t, aelEnergy("1", nm(λ), t).energy, 1e-9, `${λ} nm, ${t} s`);
  }
});
