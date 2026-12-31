import test from "node:test";
import assert from "node:assert/strict";

import { KERR_MEDIA, kerrIndexChange, kerrValuesAt, n2FromEsu, piPhaseIntensity, sapphireN2 } from "../src/physics/materials/kerr-index";
import { crystalIndices } from "../src/physics/materials/uniaxial-data";
import {
  BBO_THETA, SHG_CRYSTALS, SHG_LAMBDA, bestFocus, boydKleinmanHWalkOff, focusedShg, shgPrefactor, tunedFocus, typeIPhaseMatchingAngle, uniaxialWalkOff, waistForXi,
  xyPlaneIndex,
} from "../src/physics/materials/nonlinear-crystals";
import { boydKleinmanH } from "../src/physics/imaging/second-harmonic-generation";
import { criticalPower, nonlinearPhase } from "../src/physics/wave-optics/kerr";
import { nonlinearCoefficient } from "../src/physics/fiber-optics/fiber-nonlinear";

const deg = Math.PI / 180;

function assertRel(actual: number, expected: number, rel: number, label: string) {
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${label}: ${actual} vs ${expected}`);
}

// ------------------------------------------------------------------ Kerr index

test("nonlinear phase and γ of silica at 1550 nm (materials audit golden, PR #155)", () => {
  const m = KERR_MEDIA["silica-fiber"];
  assert.equal(m.n2, 2.6e-20);
  // k₀n₂IL = (2π/1.55e-6) · 2.6e-20 · 1e16 · 0.01 = 10.5397 rad.
  assertRel(nonlinearPhase(m.lambda, m.n2, 1e16, 0.01), 10.5397, 1e-4, "φ_NL");
  // γ = 2π · 2.6e-20 / (1.55e-6 · 80e-12) = 1.31743e-3 /(W·m).
  assertRel(nonlinearCoefficient(m.n2, m.lambda, 80e-12), 1.31743e-3, 1e-5, "γ");
  // Malitson n(1550 nm) = 1.44402.
  assertRel(m.n0, 1.44402, 1e-5, "n₀");
});

test("Dubietis Table 1 n₂ in m²/W and the fused-silica critical power at 800 nm", () => {
  // Table 1 lists n₂ in 1e-16 cm²/W: fused silica 2.4, sapphire 3.1, YVO₄ 15. The sapphire row now comes from Major
  // et al.'s fit, which agrees at 800 nm to 0.4 %.
  assertRel(KERR_MEDIA["fused-silica"].n2, 2.4e-20, 1e-12, "FS");
  assertRel(KERR_MEDIA.sapphire.n2, 3.1e-20, 5e-3, "Al₂O₃");
  assertRel(KERR_MEDIA.yvo4.n2, 15e-20, 1e-12, "YVO₄");
  // 3.77 · (800e-9)² / (8π · 1.45 · 2.4e-20) = 2.4128e-12 / 8.7462e-19 = 2.7587 MW.
  const fs = KERR_MEDIA["fused-silica"];
  assertRel(criticalPower(fs.lambda, fs.n0, fs.n2), 2.7587e6, 1e-4, "P_cr");
});

test("sapphire n₂(λ), E ∥ c: Major et al. 2004 Eq. 2 and their 550–1550 nm span", () => {
  // n₂/1e-16 cm²/W = 2.5 + 2.3 e^(−(λ−266)/46.6) + 1.0 e^(−(λ−266)/1086.3). At 1064 nm: e^(−798/46.6) = 3.7e-8 and
  // e^(−798/1086.3) = e^(−0.734604) = 0.479696, so n₂ = 2.979696e-16 cm²/W.
  assertRel(sapphireN2(1064e-9), 2.979696e-20, 1e-6, "1064 nm");
  // The abstract: n₂ falls from 3.3 to 2.8 × 10⁻¹⁶ cm²/W over 550–1550 nm.
  assertRel(sapphireN2(550e-9), 3.3e-20, 0.01, "550 nm");
  assertRel(sapphireN2(1550e-9), 2.8e-20, 0.01, "1550 nm");
  // Lower end, 270 nm: 2.5 + 2.3 e^(−4/46.6) + e^(−4/1086.3) = 2.5 + 2.110811 + 0.996325 = 5.607136.
  assertRel(sapphireN2(270e-9), 5.60714e-20, 1e-5, "270 nm");
  // The fit is stated for 270–1550 nm only.
  assert.ok(Number.isNaN(sapphireN2(260e-9)) && Number.isNaN(sapphireN2(1600e-9)));
  // The medium row: its 800 nm values and n₀ = n_e of Malitson & Dodge (1.7522 at 800 nm).
  const s = KERR_MEDIA.sapphire;
  assert.equal(s.n2, sapphireN2(800e-9));
  assertRel(s.n0, 1.7522, 1e-4, "n_e 800 nm");
  assertRel(s.dispersion!.n2(1064e-9), sapphireN2(1064e-9), 1e-15, "dispersion hook");
  // At a wavelength: the fit inside 270–1550 nm, held at its 1550 nm value above (continuous at the edge), none below.
  assert.equal(kerrValuesAt(s, 1064e-9).n2, sapphireN2(1064e-9));
  const held = kerrValuesAt(s, 2000e-9);
  assert.equal(held.status, "held");
  assertRel(held.n2, 2.80667e-20, 1e-5, "held 1550 nm value");
  assertRel(kerrValuesAt(s, 1550.01e-9).n2, sapphireN2(1550e-9), 1e-12, "continuous at 1550 nm");
  const below = kerrValuesAt(s, 250e-9);
  assert.ok(below.status === "below" && Number.isNaN(below.n2));
  // n₀ keeps following n_e (Malitson & Dodge, 0.2–5 µm) outside the n₂ fit.
  assertRel(below.n0, crystalIndices("sapphire", 250e-9).ne, 1e-12, "n_e 250 nm");
  // A medium without a fit keeps its reference values.
  assert.deepEqual(kerrValuesAt(KERR_MEDIA.yag, 1550e-9), { n2: KERR_MEDIA.yag.n2, n0: KERR_MEDIA.yag.n0, status: "fixed" });
});

test("DeSalvo 1996 n₂ from esu (Tables I–II) and Bristow 2007 silicon", () => {
  // DeSalvo et al. Sec. II: BaF₂ at 532 nm (7.5 ± 1.5) × 10⁻¹⁴ esu = (2.1 ± 0.4) × 10⁻¹⁶ cm²/W with n₀ = 1.48.
  assertRel(n2FromEsu(7.5e-14, 1.48), 2.1e-20, 0.02, "BaF₂ esu");
  // KTP 100 × 10⁻¹⁴ esu, n₀ 1.77: 40π · 1e-12 / (299792458 · 1.77) = 1.25664e-10 / 5.30633e8 = 2.36819e-19 m²/W.
  assertRel(KERR_MEDIA.ktp.n2, 2.36819e-19, 1e-5, "KTP");
  // MgF₂ 1.9 × 10⁻¹⁴ esu, n₀ 1.4: 2.38761e-12 / 4.19709e8 = 5.68872e-21 m²/W.
  assertRel(KERR_MEDIA.mgf2.n2, 5.68872e-21, 1e-5, "MgF₂");
  assert.equal(KERR_MEDIA.ktp.lambda, 1064e-9);
  // Bristow et al. abstract: peak n₂ = 1.2e-13 cm²/W at 1800 nm.
  assertRel(KERR_MEDIA.silicon.n2, 1.2e-17, 1e-12, "Si");
  assert.equal(KERR_MEDIA.silicon.lambda, 1800e-9);
  assert.ok(Number.isNaN(n2FromEsu(1e-13, 0)), "n₀ = 0 guarded");
});

test("Gases (Zahedpour 2015), CS₂ (Reichert 2014) and fused silica at 1024 nm (Wahlstrand & Cruz 2026)", () => {
  // Zahedpour et al. Table 1, 800 nm, 1 atm, electronic n₂ in 10⁻²⁰ cm²/W: N₂ 7.9, O₂ 8.1, Ar 10.1.
  assertRel(KERR_MEDIA.nitrogen.n2, 7.9e-24, 1e-12, "N₂");
  assertRel(KERR_MEDIA.oxygen.n2, 8.1e-24, 1e-12, "O₂");
  assertRel(KERR_MEDIA.argon.n2, 10.1e-24, 1e-12, "Ar");
  // Air by hand: 0.78084 · 7.9 + 0.209476 · 8.1 + 0.00934 · 10.1 = 6.168636 + 1.696756 + 0.094334 = 7.959726.
  assertRel(KERR_MEDIA.air.n2, 7.959726e-24, 1e-6, "air");
  // Peck & Reeder standard air at 0.8 µm: n − 1 = 2.750e-4.
  assertRel(KERR_MEDIA.air.n0 - 1, 2.750e-4, 1e-3, "air n₀");
  // P_cr = 3.77 λ²/(8π n₀ n₂) for N₂: 3.77 · 6.4e-13 / (8π · 1.000275 · 7.9e-24) = 1.21488e10 W.
  const n2gas = KERR_MEDIA.nitrogen;
  assertRel(criticalPower(n2gas.lambda, n2gas.n0, n2gas.n2), 1.21488e10, 1e-5, "P_cr N₂");
  // Reichert et al. 2016 erratum (Optica 3, 657, doi 10.1364/OPTICA.3.000657) corrected Table 1: electronic 1.5, collision 1.0, libration 7.6, diffusive 18 (10⁻¹⁹ m²/W); Eq. 18 (Optica 1, 436, p. 442) sums them for pulses > 10 ps. Read 2026-11 (erratum p. 658; 800 nm, 50 fs pump).
  assertRel(KERR_MEDIA.cs2.n2, 1.5e-19, 1e-12, "CS₂ fs");
  assertRel(KERR_MEDIA["cs2-long"].n2, 2.81e-18, 1e-12, "CS₂ > 10 ps");
  // Kedenburg et al.: n² = 1 + 1.50387 · 0.64/(0.64 − 0.03049) = 2.579097 → n = 1.605957 at 800 nm.
  assertRel(KERR_MEDIA.cs2.n0, 1.605957, 1e-6, "CS₂ n₀");
  // Wahlstrand & Cruz Sec. III: 2.18 × 10⁻¹⁶ cm²/W at 1024 nm, consistent with DeSalvo's fused silica (Table I, E_g 7.8 eV
  // row) 7.4 × 10⁻¹⁴ esu at 1064 nm: 40π · 7.4e-14 / (299792458 · 1.45) = 2.13921e-20 m²/W.
  assertRel(KERR_MEDIA["fused-silica-1024"].n2, 2.18e-20, 1e-12, "FS 1024");
  assertRel(n2FromEsu(7.4e-14, 1.45), 2.13921e-20, 1e-5, "FS 1064 esu");
  assert.equal(KERR_MEDIA["fused-silica-1024"].lambda, 1024e-9);
});

test("Kerr index change, π-phase intensity and their domain guards", () => {
  assertRel(kerrIndexChange(2.6e-20, 1e16), 2.6e-4, 1e-12, "Δn");
  // λ/(2n₂L) = 1.55e-6 / (2 · 2.6e-20 · 0.01) = 2.98077e15 W/m², where φ = π.
  const Ipi = piPhaseIntensity(1.55e-6, 2.6e-20, 0.01);
  assertRel(Ipi, 2.98077e15, 1e-5, "I_π");
  assertRel(nonlinearPhase(1.55e-6, 2.6e-20, Ipi, 0.01), Math.PI, 1e-12, "φ(I_π)");
  assert.ok(Number.isNaN(kerrIndexChange(2.6e-20, -1)));
  assert.ok(Number.isNaN(piPhaseIntensity(1.55e-6, 0, 0.01)));
});

// ------------------------------------------------------------------ SHG crystals

test("BBO type I 1064 nm: phase-matching angle, walk-off and d_eff from the EKSMA sheet", () => {
  // sin²θ = (1.6551⁻² − 1.6750⁻²)/(1.5555⁻² − 1.6750⁻²) = 0.0086229/0.0568686 = 0.151628 → θ = 22.916°.
  assertRel(BBO_THETA / deg, 22.916, 1e-4, "θ");
  // EKSMA quotes a 55.9 mrad walk-off for type I SHG of 1064 nm.
  assertRel(uniaxialWalkOff(1.675, 1.5555, BBO_THETA), 55.9e-3, 3e-3, "ρ");
  // d₃₁ sinθ + d₂₂ cosθ = 0.08 · 0.38940 + 2.2 · 0.92107 = 2.0576 pm/V.
  assertRel(SHG_CRYSTALS.bbo.deff, 2.0576e-12, 1e-4, "d_eff");
  // n_o(ω) below n_e(2ω): no type I phase matching.
  assert.ok(Number.isNaN(typeIPhaseMatchingAngle(1.5, 1.675, 1.5555)));
});

test("d_eff of LBO, KTP and LiNbO₃ from their tensors (EKSMA sheets, Shoji et al. 1997)", () => {
  // LBO: d₃₂ cos 11.6° = 0.98 · 0.979575 = 0.95998 pm/V.
  assertRel(SHG_CRYSTALS.lbo.deff, 0.95998e-12, 1e-4, "LBO");
  // KTP: d₁₅ sin²23.5° + d₂₄ cos²23.5° = 1.95 · 0.159001 + 3.9 · 0.840999 = 3.58995 pm/V.
  assertRel(SHG_CRYSTALS.ktp.deff, 3.58995e-12, 1e-5, "KTP");
  // 2d₃₃/π = 2 · 25.0/π = 15.9155 pm/V; the audit's Nikogosyan value is 15.9.
  assertRel(SHG_CRYSTALS.ppln.deff, 15.9155e-12, 1e-5, "PPLN");
  assertRel(SHG_CRYSTALS["mgo-ln"].deff, 4.4e-12, 1e-12, "MgO:LN");
});

test("the EKSMA cut angles phase-match their own indices (KTP type II, LBO type I)", () => {
  const ktp = SHG_CRYSTALS.ktp;
  // Mean fundamental index (1.8296 + n(23.5°, 1064 nm) = 1.74670)/2 vs the SH index n(23.5°, 532 nm) = 1.78811.
  assertRel(xyPlaneIndex(1.7404, 1.7479, 23.5 * deg), 1.7467, 1e-5, "KTP n(φ)");
  assert.ok(Math.abs(ktp.nOmega - ktp.n2Omega) < 2e-4, `KTP Δn ${ktp.nOmega - ktp.n2Omega}`);
  const lbo = SHG_CRYSTALS.lbo;
  assert.ok(Math.abs(lbo.nOmega - lbo.n2Omega) < 3e-4, `LBO Δn ${lbo.nOmega - lbo.n2Omega}`);
});

test("focused SHG at Δk = 0 follows h = arctan²ξ/ξ, largest at ξ = 1.39", () => {
  const input = { lambda: SHG_LAMBDA, length: 0.01, deff: 16e-12, nOmega: 2.15, n2Omega: 2.23, w0: 30e-6 };
  const r = focusedShg(input);
  // b = 2π · 2.15 · (30e-6)² / 1.064e-6 = 11.4266 mm, ξ = 0.875152.
  assertRel(r.b, 11.4266e-3, 1e-5, "b");
  assertRel(r.h, Math.atan(r.xi) ** 2 / r.xi, 1e-6, "h");
  // 16π² d² L / (ε₀ c n_ω n_2ω λ³) = 4.04259e-22 / 1.53298e-20 = 0.026371 /W per unit h.
  assertRel(shgPrefactor(input.lambda, input.length, input.deff, input.nOmega, input.n2Omega), 0.026371, 1e-4, "prefactor");
  const at = (xi: number) => focusedShg({ ...input, w0: waistForXi(input.lambda, input.nOmega, input.length, xi) }).h;
  assertRel(at(1.39), 0.6455, 1e-3, "h(1.39)");
  assert.ok(at(1.2) < at(1.39) && at(1.6) < at(1.39), "maximum at 1.39");
  assert.ok(Number.isNaN(focusedShg({ ...input, w0: 0 }).K));
});

test("Δk tuned at a given focus", () => {
  // BK 1968: h = 1.068 at ξ = 2.84 for σ = 0.57.
  const peak = tunedFocus(0, 2.84);
  assertRel(peak.h, 1.068, 2e-3, "h at ξ = 2.84");
  assertRel(peak.sigma, 0.57, 0.02, "σ at ξ = 2.84");
  // Weak focus: h → ξ whatever σ is; the phase of the focus advances one radian per b/2, so σ → 1.
  assertRel(tunedFocus(0, 0.05).h, 0.05, 2e-3, "h for a weak focus");
  assertRel(tunedFocus(0, 0.05).sigma, 1, 5e-3, "σ for a weak focus");
  // Never below a scan of σ, from weak to very tight focusing, with and without walk-off.
  for (const B of [0, 1, 8.7]) {
    for (const xi of [0.01, 0.3, 1, 10, 100]) {
      const h = tunedFocus(B, xi).h;
      let scan = 0;
      for (let i = 0; i <= 300; i++) scan = Math.max(scan, boydKleinmanHWalkOff(i / 200, B, xi), boydKleinmanHWalkOff(i / (30 * xi), B, xi));
      assert.ok(h >= scan * (1 - 1e-5), `B = ${B}, ξ = ${xi}: ${h} against ${scan}`);
    }
  }
  assert.ok(Number.isNaN(tunedFocus(-1, 1).h) && Number.isNaN(tunedFocus(0, 0).h));
});

test("Boyd–Kleinman h(σ, B, ξ) with walk-off", () => {
  // B = 0 reduces to the single-integral h(σ, ξ).
  for (const [sigma, xi] of [[0, 0.1], [0, 1.39], [0.57, 2.84], [1, 5], [-1, 3], [0.5, 50]]) {
    assertRel(boydKleinmanHWalkOff(sigma, 0, xi), boydKleinmanH(sigma, xi), 1e-6, `B = 0, σ = ${sigma}, ξ = ${xi}`);
  }
  // Weak focusing (ξ ≪ 1, the denominators → 1): the BK double integral becomes
  // (1/4ξ)∫∫ e^{−(B²/ξ)(τ−τ′)²} = ξ[√π erf(t)/t − (1 − e^{−t²})/t²], t = 2B√ξ. B = 10, ξ = 0.01: t = 2, erf 2 = 0.9953223,
  // h = 0.01 · (0.8820814 − 0.2454211) = 0.0063666.
  assertRel(boydKleinmanHWalkOff(0, 10, 0.01), 0.0063666, 1e-4, "weak focusing");
  // BK 1968: h_mm = 1.068 at ξ = 2.84, σ = 0.57 without walk-off; ξ = 1.39 and h = 0.646 at σ = 0.
  const opt = bestFocus(0, true), pm = bestFocus(0);
  assertRel(opt.h, 1.068, 2e-3, "h_mm");
  assertRel(opt.xi, 2.84, 0.01, "ξ_m");
  assertRel(pm.xi, 1.392, 1e-3, "ξ at σ = 0");
  // BBO, 10 mm, w₀ = 30 µm: ρ = 55.81 mrad, B = 0.05581 · √(0.01 · 2π · 1.6551/1.064e-6)/2 = 8.725, ξ = 1.137,
  // h = 0.0792 (an independent 2-D quadrature in the session 175 review gave 0.080 with σ tuned) instead of 0.635.
  const bbo = SHG_CRYSTALS.bbo;
  const r = focusedShg({ lambda: SHG_LAMBDA, length: 0.01, deff: bbo.deff, nOmega: bbo.nOmega, n2Omega: bbo.n2Omega, w0: 30e-6, walkOff: bbo.walkOff });
  assertRel(r.B, 8.725, 1e-3, "B");
  assertRel(r.h, 0.0792, 2e-3, "h");
  assert.equal(SHG_CRYSTALS.ppln.walkOff, 0);
  assert.ok(Number.isNaN(boydKleinmanHWalkOff(0, -1, 1)), "B < 0");
});
