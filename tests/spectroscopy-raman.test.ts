import test from "node:test";
import assert from "node:assert/strict";

import { c2_radiation } from "../src/physics/constants";
import { complex } from "../src/physics/complex";
import {
  antiStokesStokesRatio, antiStokesWavelength, ramanShiftEnergy, ramanShiftOf, stokesWavelength,
} from "../src/physics/spectroscopy/raman";
import {
  poleAndEquator, sersEnhancement, silverPermittivity, silverSphereField, silverSpherePermittivity, silverSphereResonance,
} from "../src/physics/spectroscopy/sers";
import { sphereField } from "../src/physics/spectroscopy/mie-field";

function assertRel(actual: number, expected: number, tol: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) < tol, `${label}: ${actual} vs ${expected}`);
}

const perCm = 100; // 1 cm⁻¹ in 1/m

test("Raman shift: 532 nm and 1000 cm⁻¹ give 561.893 nm (Stokes) and 505.127 nm (anti-Stokes)", () => {
  // Hand calculation (audit value, PR #127): 10⁷/(18796.99 ∓ 1000).
  assertRel(stokesWavelength(532e-9, 1000 * perCm) * 1e9, 561.8927, 1e-6, "Stokes");
  assertRel(antiStokesWavelength(532e-9, 1000 * perCm) * 1e9, 505.1272, 1e-6, "anti-Stokes");
  // Inverse: the shift of each line, with the sign of its side.
  assertRel(ramanShiftOf(532e-9, 561.892691e-9) / perCm, 1000, 1e-6, "shift of the Stokes line");
  assertRel(ramanShiftOf(532e-9, 505.127231e-9) / perCm, -1000, 1e-6, "shift of the anti-Stokes line");
  // 1000 cm⁻¹ = 123.984 meV (hc = 1.239842 eV µm).
  assertRel(ramanShiftEnergy(1000 * perCm) / 1.602176634e-22, 123.9842, 1e-6, "energy, meV");
  // Edge: a shift at or above the laser wavenumber has no Stokes line.
  assert.ok(Number.isNaN(stokesWavelength(532e-9, 1 / 532e-9)), "shift = ν̃_L");
  assert.ok(Number.isNaN(ramanShiftOf(0, 500e-9)), "λ_L = 0");
});

test("Anti-Stokes/Stokes ratio of the silicon 520.7 cm⁻¹ phonon at 532 nm and 295 K", () => {
  // Hand calculation: x = c₂Ω̃/T = 1.4387769 cm K · 520.7 cm⁻¹/295 K = 2.539563, e^−x = 0.0789009;
  // ((18796.992 + 520.7)/(18796.992 − 520.7))³ = 1.180868 → 0.0931715 for photon counts; ⁴ = 1.248155 → 0.0984805 for power.
  const x = (c2_radiation * 520.7 * perCm) / 295;
  assertRel(x, 2.539563, 1e-6, "x");
  assertRel(antiStokesStokesRatio(532e-9, 520.7 * perCm, 295, "photon"), 0.0931715, 1e-6, "photon");
  assertRel(antiStokesStokesRatio(532e-9, 520.7 * perCm, 295, "power"), 0.0984805, 1e-6, "power");
  // High-temperature limit: the Boltzmann factor → 1, only the frequency factor stays.
  const f = (1 / 532e-9 + 52070) / (1 / 532e-9 - 52070);
  assertRel(antiStokesStokesRatio(532e-9, 520.7 * perCm, 1e12, "photon"), f ** 3, 1e-8, "T → ∞");
  assert.ok(Number.isNaN(antiStokesStokesRatio(532e-9, 520.7 * perCm, 0, "photon")), "T = 0");
});

test("field at a sphere: a very small one follows the electrostatic dipole", () => {
  // g = (ε − ε_m)/(ε + 2ε_m), |1 + 2g|² at the pole and |1 − g|² at the equator; a conductor gives 9 and 0, EF 81 and on
  // average 81/5 (Jackson, Classical Electrodynamics, 3rd ed., §4.4; Bohren & Huffman ch. 5).
  const small = (re: number, im: number, epsM = 1, d = 0) => sphereField(complex(re, im), epsM, 1e-10, 500e-9, d)!;
  const metal = small(-1e4, 0);
  const f = poleAndEquator(metal);
  assertRel(f.pole, 9, 2e-3, "pole |E/E₀|²");
  assert.ok(f.equator < 1e-4, "equator");
  const ef = sersEnhancement(metal, metal);
  assertRel(ef.max, 81, 3e-3, "EF max");
  assertRel(ef.average, 16.2, 3e-3, "EF average");
  assert.ok(ef.maxAngle < 1e-3, "at the pole");
  // One radius out the dipole field falls by (1/2)³: (1 + 2/8)² = 1.5625.
  assertRel(poleAndEquator(small(-1e4, 0, 1, 1e-10)).pole, 1.5625, 1e-3, "d = a");
  const same = sersEnhancement(small(1.77, 0, 1.77), small(1.77, 0, 1.77));
  assertRel(same.max, 1, 1e-9, "no contrast, max");
  assertRel(same.average, 1, 1e-6, "no contrast, average");
  // ε = 4 at the laser (g = 0.5: 4 and 0.25), 1/7 at the Raman line (g = −0.4: 0.04 and 1.96). With u the squared cosine
  // from the axis, EF = (0.25 + 3.75u)(1.96 − 1.92u), largest 2.128781 at u = 6.87/14.4; the pole has 0.16.
  const mid = sersEnhancement(small(4, 0), small(1 / 7, 0));
  assertRel(mid.max, 2.12878125, 1e-4, "maximum between pole and equator");
  assertRel(mid.maxAngle, Math.acos(Math.sqrt(6.87 / 14.4)), 2e-3, "its angle");
  assertRel(mid.pole, 0.16, 1e-4, "pole");
});

test("field at a sphere: Mie theory against a separate calculation with the Bessel functions of SciPy", () => {
  const eps = complex(-5, 0.3);
  const at = (a: number, d: number, u: number) => sphereField(eps, 1.7689, a, 426e-9, d)!.at(u);
  for (const [a, d, u, P, Q] of [
    [15.5e-9, 0, 0, 199.8616694, 25.96716896],
    [100e-9, 0, 0, 28.66880661, 1.043758935],
    [100e-9, 5e-9, 0.5, 10.07743831, 0.4629030483],
  ]) {
    assertRel(at(a, d, u).P, P, 1e-7, `P, a = ${a}`);
    assertRel(at(a, d, u).Q, Q, 1e-7, `Q, a = ${a}`);
  }
  // Silver sphere of 10 nm radius in water, 405 nm and 1000 cm⁻¹: EF averaged with 40 Gauss points in cosθ × 64 in φ.
  const field = (wavelength: number) => silverSphereField(wavelength, 1.33 ** 2, 10e-9, 0);
  const ef = sersEnhancement(field(405e-9), field(stokesWavelength(405e-9, 1000 * perCm)));
  assertRel(ef.average, 4127.901354, 1e-6, "average");
  assertRel(ef.max, 17041.39214, 1e-6, "maximum");
  assert.equal(sphereField(eps, 1.7689, 0, 426e-9, 0), null);
});

test("silver in a small sphere: surface collisions v_F/a broaden the resonance, the bulk values return for a large one", () => {
  const bulk = silverPermittivity(405e-9);
  // Hand: ħv_F/a = 6.582e-16 eV s · 1.39e6 m/s / 10 nm = 0.0915 eV; Im Δε = ω_p²/E³ · 0.0915 eV ≈ 0.25 at 3.061 eV.
  assertRel(silverSpherePermittivity(405e-9, 10e-9).im - bulk.im, 0.25, 0.03, "added loss");
  assertRel(silverSpherePermittivity(405e-9, 1e-3).im, bulk.im, 1e-4, "large sphere");
  assert.ok(Number.isNaN(silverPermittivity(250e-9).re), "below the table");
});

test("silver sphere: resonance near Re ε = −2ε_m when small, further to the red when large", () => {
  const water = 1.33 ** 2;
  const small = silverSphereResonance(water, 5e-9);
  assert.ok(Math.abs(small * 1e9 - 383.5) <= 2, `water ${small * 1e9}`);
  assert.ok(Math.abs(silverPermittivity(small).re + 2 * water) < 0.15, `Re ε ${silverPermittivity(small).re}`);
  assert.ok(Math.abs(silverSphereResonance(1, 2.5e-9) * 1e9 - 354.5) <= 1, "air");
  assert.ok(silverSphereResonance(water, 50e-9) > small + 80e-9, "100 nm sphere");
});
