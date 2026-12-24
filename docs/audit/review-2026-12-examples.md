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

## Open questions for the owner

1. **Strehl ratio without correction** (`strehlRatio` in `src/physics/free-space-comms/turbulence.ts`, used on
   /free-space-comms/adaptive-optics and /imaging/adaptive-optics). The formula e^(−σ²) + (1 − e^(−σ²))/(1 + (D/r₀)²) is
   made for corrected light. With the full uncorrected variance it reads high near D/r₀ = 1: 0.514 at D/r₀ = 1.27, where
   the mean over Kolmogorov turbulence (the telescope's MTF times exp(−3.44 (x D/r₀)^(5/3)), Fried 1966) is 0.335; at
   D/r₀ = 1 it is 0.679 against 0.445. Using that integral for the uncorrected value would change `strehlNoAo` and
   `aoImprovement` in the reference checks and one assertion in `tests/fso-turbulence.test.ts`. Until then the example
   says that the value is too high and gives the integral.

## Notes

- Laser safety: the scanned lidar value was compared with a brute-force sum over the pulses of one pass (worst phase and
  window). That gives 0.105 µJ at 1 m where the page gives 0.088 µJ. The page is the stricter one, by its stated
  convention for the length of a pass, so nothing was changed.
- Fibre bend loss: the factor of the elasto-optic correction is 1.254 here (from the strain coefficients of silica) and
  1.28 in the fit of Schermer and Cole. The loss at 10 mm would be 17 % lower with 1.28. The page states its choice.
