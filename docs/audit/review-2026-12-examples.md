# Review, December 2026: independent check of the older worked examples

The first 30 examples of this check are described in pull request #405. This list covers the 280 older ones. Method for
each: every quoted number is recomputed in a separate Python script (numpy/scipy) from the physics, not from the site's
code; every sentence with a physical claim is tested; counts and yes/no values are looked at for stray decimals; the
limits of each page field are compared with those of its tool. No formula, golden value, tolerance or reference is
changed in the review itself; the three formulas in question were changed afterwards, see below. Tests: `tests/worked-examples-older.test.ts`, `tests/page-field-limits.test.ts`.

| Category | Examples | Faults found and fixed | Formula in question, no. |
|---|---|---|---|
| Laser safety | 26 | 1 text (bare diode: did not say that the cornea, not the retina, sets the optical density of 4.50); 96 page fields without the upper limit of their tool | none |
| Fibre optics | 31 | 1 text (splice: the losses of offset and tilt "alone" are those of two standard fibres; the parts don't add up to the total and the text now says why); 44 page fields without the limits of their tool | none |
| Free-space links | 16 | 3 texts (point-ahead: 1.22 λ/D is an angle from the axis, not a width; lasercom: the spot radius holds the transmitter's losses and doesn't fit the share caught; adaptive optics: Strehl ratio without correction) | 1 |
| Detectors | 37 | none | none |
| Imaging | 41 | 1 text (called 0.75 mW at 840 nm the exposure limit; the limit for a point source and long exposure is 0.733 mW) | 1 (same formula) |
| Spectroscopy | 29 | 1 page field without the upper limit of its tool | none |
| Thin film | 28 | 1 text (sputtering: spoke of a worn ring, but the rate is that of an evenly worn disc, 2.93 nm/s against 2.67 nm/s for a ring); 80 page fields without the limits of their tool | none |
| Wave optics | 24 | 1 text (pump diode: the fast-axis angle of 37.6° is a small-angle estimate and reads low) | 2 |
| Polarization | 23 | 2 texts (cube polarizer: the numbers are those of five pairs and one more high-index layer; quarter-wave plate: 13.88 waves at 650 nm left out the dispersion of quartz, it is 13.85); 14 page fields without the limits of their tool | none |
| Materials | 21 | none | none |
| Spatial light modulators | 4 | none | none |

## Formulas changed after this review

The owner agreed to all three. Reference values that changed are given as old → new; the new ones were also computed by a separate
script (SciPy).

1. **Strehl ratio without correction** (/free-space-comms/adaptive-optics, /imaging/adaptive-optics). The formula
   e^(−σ²) + (1 − e^(−σ²))/(1 + (D/r₀)²) is made for corrected light and read high without correction. The uncorrected value is
   now Fried's long-exposure integral (the telescope's MTF times exp(−3.44 (x D/r₀)^(5/3)), Fried 1966), `longExposureStrehl`.
   - D/r₀ = 1.27 (link page, defaults): 0.5135 → 0.3354, and the improvement by adaptive optics 1.911 → 2.926.
   - D/r₀ = 2.29 (link page, second reference case): 0.1748 → 0.1408.
   - D/r₀ = 10 (imaging page, defaults): 0.00990 → 0.00939.
   - A loop that corrects nothing now gives the uncorrected value too, with a note. The corrected values are unchanged; the pages say
     that they read high when little is corrected.
2. **Far-field angle of a laser diode** (/wave-optics/diode-laser-resonator). The width was √(2 ln 2) · atan(λ/(πw)), a small-angle
   form. It is now that of cos²θ exp(−2 (πw sin θ/λ)²), the Rayleigh–Sommerfeld integral for a Gaussian field in the facet plane.
   - Fast axis, w = 0.5 µm at 980 nm: 37.63° → 39.07°. Without the factor cos²θ it would be 43.1°; the integral has the factor, and a
     direct sum over the near field in `tests/wave-optics-laser-resonators-b.test.ts` confirms it.
   - Slow axis, w = 2 µm: 10.44° → 10.47°.
3. **Microbending loss** (/fiber-optics/micro-bend). The radiation was a set of plane waves, as if the fibre had no core. It is now the
   field of the step fibre itself.
   - Λ = 0.5 mm, A = 20 nm (defaults): 1.171 → 2.643 dB/m (0.2697 → 0.6086 per metre).
   - Λ = 0.2 mm, A = 20 nm: 6.921 → 0.3266 dB/m.
   - The third reference case moved from Λ = 0.1 mm to 0.3 mm (536.8 dB over 100 m at A = 50 nm): at 0.1 mm the new loss is close to a
     zero, where the wave has a node at the core boundary, and a value there tests little. For the same reason the 1310 nm case in
     `tests/fiber-micro-bend-summary.test.ts` moved from 0.1 mm to 0.2 mm.
   - Checks: the same loss worked out in the frame of the bent fibre (0.3 % apart at 0.5 mm, 5 % at 0.2 mm), and the sum over all periods
     against the loss of a sharp kink, (k n θ)²⟨x²⟩ (0.1 %).
   - Petermann's Gaussian-mode formula stays on the page for comparison, with its values unchanged.

## Notes

- Fields that differ from their tool on purpose are named in `tests/page-field-limits.test.ts`: nine materials fields where
  the tool takes a special value for "as in the table", and the temperature of the terahertz page's water model.
- Not recomputed from first principles, because they are fits or table values: the Verdet constant of TGG, the Raman gain of
  diamond, the electro-optic coefficient of KD*P, the optical constants of gold for X-rays and of aluminium, the refractive
  index of water at 0.5 THz, the indices of ZnSe, polystyrene and PMMA, the absorption of silicon, the electron path length in
  silicon and the solar spectrum. What the examples derive from them
  was recomputed.
- Laser safety: the scanned lidar value was compared with a brute-force sum over the pulses of one pass (worst phase and
  window). That gives 0.105 µJ at 1 m where the page gives 0.088 µJ. The page is the stricter one, by its stated
  convention for the length of a pass, so nothing was changed.
- Fibre bend loss: the factor of the elasto-optic correction is 1.254 here (from the strain coefficients of silica) and
  1.28 in the fit of Schermer and Cole. The loss at 10 mm would be 17 % lower with 1.28. The page states its choice.
