# Review, December 2026: independent physics check

Base: `origin/main` at `aced448d`. Scope: all 415 calculators; an earlier pass covered 132 of them, this one the other 283.

## Method

- **Second implementation.** Each formula was written again in Python (NumPy, SciPy) from the model the page states and
  its sources, without the site's code: own mode solver, transfer matrices, diffraction and confocal integrals, rate
  equations, resonators, exposure limits. The page's schema was then run at its defaults and at random inputs, and the two
  sets of results compared (0.1 % tolerance; 0.2 % for the last batch).
- **Reference data.** Refractive indices, and the metals of the coating pages, were compared with the data files of the
  refractiveindex.info database.
- **Every difference** was traced to its cause before it was accepted or rejected.

## Coverage (the 283 calculators of this pass)

| Category | Calculators | Values compared (about) |
|---|---|---|
| Laser safety | 35 | 3 300 |
| Fibre optics | 33 | 1 100 |
| Detectors, free-space communications | 30 | 900 |
| Polarization, spatial light modulators | 31 | 2 000 |
| Materials | 25 | 1 100 |
| Wave optics | 31 | 1 400 |
| Spectroscopy | 29 | 1 200 |
| Thin films | 34 | 1 050 |
| Imaging | 35 | 1 700 |

**Covered only in part:**

- laser safety: several wavelengths at once, scanned beams, enclosures, the UV weighting S(λ);
- fibre: dispersion-shifted, low-water-peak, specialty-fiber, SBS and SRS thresholds;
- detectors and links: ccd-vs-cmos, intensified-ccd, receiver-fov, the scores of wavelength-selection;
- coatings: the band means of cold-mirror, ir-blocking, uv-blocking, solar-protection and wide-bandpass (their stacks,
  edges and zones use the transfer matrix that was checked on the other pages);
- polarization and modulators: the catalogue data of polarizer-types, polarization-scrambling, dmd-holography;
- spectroscopy and imaging: phase-correction, spectral-deconvolution, and the pages built on the FPbase spectra.

**Limit of the laser-safety check.** The ICNIRP 2013 limits were implemented again from the tables as recorded in the
earlier audit (`fable-2026-11-laser-safety.md`), which was made against the ICNIRP text. The PDF itself was not reread, and
the text of IEC 60825-1:2014 was not available.

## Result

No result contradicts its cited source, so no formula, default or reference value changed. One question about a safety limit
was left; it has since been settled the cautious way (D1).

### D1 (cap applied): Class 1 and 3R above the Class 3B limit just below 1250 nm

For a large apparent source, `classification` gave Class 1 and 3R limits that lay above the 0.5 W of Class 3B.
The page checks 1 and 3R first, so a beam above the Class 3B limit could come out as Class 1 or 3R.

| λ | Apparent source α | Power | Page said | Class 1 / 3R / 3B limit then |
|---|---|---|---|---|
| 1240 nm | 100 mrad | 600 mW | Class 1 | 613 mW / 3.07 W / 0.5 W |
| 1200 nm | 100 mrad | 600 mW | Class 3R | 585 mW / 2.92 W / 0.5 W |
| 1200 nm | 60 mrad | 600 mW | Class 3R | 443 mW / 2.22 W / 0.5 W |

- **Where.** Between about 1160 and 1250 nm. Class 3R exceeds 0.5 W from α ≈ 10 mrad up (1160 nm at 100 mrad, 1225 nm at
  10 mrad); Class 1 only near α = 100 mrad from 1200 nm. Small sources (α = 1.5 to 5 mrad) are not affected.
- **Why it was open.** The limits followed the stated formulas. The code capped Classes 1, 1M and 3R at the Class 3B limit at
  1250–1400 nm only, after Schulmeister's 2017 white paper. Whether the standard also puts a beam above the Class 3B limit
  into Class 4 at shorter wavelengths needs the text of IEC 60825-1:2014 (4.3 and the notes to Tables 3 to 8).
- **Fix (owner's decision).** Classes 1, 1M and 3R are now capped at the Class 3B limit at every wavelength, and the three
  beams above are Class 4. In a comparison of 5 880 cases before and after, every change was towards the stricter side.
  CW results change only in the range above. For a single emission (`ael-limits`, `ansi-iec-comparison`) the cap also lowers
  Class 3R from about 795 nm at 100 mrad, and Class 1 (3 ms to 1 s) and 3R (5 µs to 9 s) above 0.1 mm at any source size.
  The text of the standard is still unread (`docs/unverified-sources.md`).

## Differences that are not errors

| Page | Difference | Reason |
|---|---|---|
| gires-tournois | Group delay 65.3 fs against 0.68 fs at the defaults | The sign of the front reflection. The page takes both mirrors with the same sign and says so; the other sign shifts the pattern by π (known as P3-M4) |
| dye-laser-resonator, q-switched-laser, thin-disk-laser | About 1 % in the loss | A loss L per pass is counted as −ln(1 − L), not as L |
| bend-insensitive | Factor 2.7 at a large radius | The elasto-optic radius factor is about 1.25 from the glass data, 1.28 in the fit of Schermer and Cole. The page states the first |
| confocal-pin-hole | 0.3 % | 0.886 in Wilhelm's formula against its rounded 0.88 |
| confocal pages, adaptive-optics | 0.1–0.2 % | Interpolated tables; rounded values in Noll's table |
| diode-laser-resonator | 0.6 % at a small near field | Full width as √(2 ln 2) times the 1/e² angle, a small-angle form the page states (replaced since, see review-2026-12-examples.md) |
| electron-spectroscopy | 0.14 % | 95 % depth as ln 20 = 2.996 times the attenuation length, against 3 |
