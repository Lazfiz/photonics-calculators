# Review, December 2026: independent check of the older worked examples

The first 30 examples of this check are described in pull request #405. This list covers the 280 older ones. Method for
each: every quoted number is recomputed in a separate Python script (numpy/scipy) from the physics, not from the site's
code; every sentence with a physical claim is tested; counts and yes/no values are looked at for stray decimals; the
limits of each page field are compared with those of its tool. No formula, golden value, tolerance or reference is
changed; those are listed as open questions. Tests: `tests/worked-examples-older.test.ts`, `tests/page-field-limits.test.ts`.

| Category | Examples | Faults found and fixed | Open questions |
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

## Open questions for the owner

1. **Strehl ratio without correction** (`strehlRatio` in `src/physics/free-space-comms/turbulence.ts`, used on
   /free-space-comms/adaptive-optics and /imaging/adaptive-optics). The formula e^(−σ²) + (1 − e^(−σ²))/(1 + (D/r₀)²) is
   made for corrected light. With the full uncorrected variance it reads high near D/r₀ = 1: 0.514 at D/r₀ = 1.27, where
   the mean over Kolmogorov turbulence (the telescope's MTF times exp(−3.44 (x D/r₀)^(5/3)), Fried 1966) is 0.335; at
   D/r₀ = 1 it is 0.679 against 0.445. Using that integral for the uncorrected value would change `strehlNoAo` and
   `aoImprovement` in the reference checks and one assertion in `tests/fso-turbulence.test.ts`. Until then the example
   says that the value is too high and gives the integral.
2. **Far-field angle of a laser diode** (`gaussianFarField` in the wave-optics physics, used on
   /wave-optics/diode-laser-resonator). The width at half maximum is √(2 ln 2) · atan(λ/(πw)), which its comment calls
   paraxial. For w = 0.5 µm at 980 nm it gives 37.6°. The far field of the same Gaussian, exp(−2 (πw sin θ/λ)²), is 43.1°
   wide, or 39.1° with the obliquity factor cos² θ. A change would alter `fastFwhm` and `slowFwhm` in the reference check.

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
