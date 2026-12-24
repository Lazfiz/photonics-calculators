# Review, December 2026: independent check of the older worked examples

The first 30 examples of this check are described in pull request #405. This list covers the 280 older ones. Method for
each: every quoted number is recomputed in a separate Python script (numpy/scipy) from the physics, not from the site's
code; every sentence with a physical claim is tested; counts and yes/no values are looked at for stray decimals; the
limits of each page field are compared with those of its tool. No formula, golden value, tolerance or reference is
changed; those are listed as open questions. Tests: `tests/worked-examples-older.test.ts`, `tests/page-field-limits.test.ts`.

| Category | Examples | Faults found and fixed | Open questions |
|---|---|---|---|
| Laser safety | 26 | 1 text (bare diode: did not say that the cornea, not the retina, sets the optical density of 4.50); 96 page fields without the upper limit of their tool | none |

## Notes

- Laser safety: the scanned lidar value was compared with a brute-force sum over the pulses of one pass (worst phase and
  window). That gives 0.105 µJ at 1 m where the page gives 0.088 µJ. The page is the stricter one, by its stated
  convention for the length of a pass, so nothing was changed.
