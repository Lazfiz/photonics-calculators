# Review, December 2026: every page in a browser

Base: `origin/main` at `1ab2dcc4`. Scope: all 415 calculator pages in Chromium at phone width (390 px) and desktop width
(1280 px), for the layout, chart and input problems that reading the source doesn't show. The text and the agreement
between pages were covered in `review-2026-12-text.md`.

## Method

- **Load.** Production build, both widths. Recorded: page, console and hydration errors, failed requests, sideways
  overflow, clipped text, overlapping or cut chart labels, empty charts, and NaN, Infinity or long floats in the text.
- **Inputs.** Each of the 2717 inputs was set to its minimum and maximum (where it has them) and 10 % above its default, and each list to
  every option (the first 12), with the page text checked after each change. One input per page was changed and the
  page reloaded, to see that the URL brings the state back.
- **Buttons.** Every preset button and list option was clicked once, looking for values with more than nine digits in
  the input fields.
- **Pass 2.** Each candidate was measured again after the page had settled, and looked at in a screenshot or
  reproduced from the source. The full run was repeated on the fixed build;
  the fixes that came out of it (single-ar's flat curve, B10, two presets) were checked on their pages in a last build.

## Pages checked

| Category | Pages | Findings |
|---|---|---|
| detectors | 54 | B9 |
| fiber-optics | 47 | B1, B5, B7, B9 |
| free-space-comms | 26 | B2 |
| imaging | 61 | B3 |
| laser-safety | 40 | none |
| materials | 27 | none |
| polarization | 33 | B6, B7, B10 |
| spatial-light-modulators | 4 | B8 |
| spectroscopy | 41 | B9 |
| thin-film | 45 | B4, B6 |
| wave-optics | 37 | none |

No page has a script, console or hydration error, a failed request, or lasting sideways overflow, and every page
restores its state from the URL.

## Findings

| ID | Page | Finding | Evidence | Fix |
|---|---|---|---|---|
| B1 | attenuation | The spectrum is a flat line at the top of a chart that runs down to 10⁻³⁰⁰ dB/km, with the default inputs | The page gave the log axis a range of exponents (−3 …); the chart component takes data values | 10⁻³ dB/km to the top of the curve |
| B2 | wavelength-selection | The radar chart is a white disc on the dark page, and "Components" and "Eye safety" are cut at phone width | No polar background colour; 20 px side margins | Transparent background, wider margins |
| B3 | second-harmonic-generation, and any log axis over many decades | The tick labels are printed on top of each other at phone width | One label per decade, whatever the height | Every 2nd, 3rd … decade once there are more than twice the wanted number |
| B4 | notch-filter | "OD 3: NaN, OD 4: NaN" when the high index is not above the low one | No stack reaches the OD | "—" |
| B5 | fiber-taper | "taper ratio r₀/r_w = 3.7332419967990015e+32" for a short hot zone | Read on the page | Three digits; exponent above 10⁵ |
| B6 | single-ar, hard-coating, wedge-film, phase-shift-coating, dual-band-ar, polarizer-extinction | A flat curve has no ticks, or ticks such as "4.257999496094732e-2" | The axis spans the rounding noise, about 10⁻¹⁵ of the value | A flat curve gets ±10 % around it |
| B7 | polarizing-beamsplitter, four-wave-mixing, macro-bending-loss, mode-field-diameter | Ticks such as "9.999999999999999e+24M" at extreme inputs | "M" was put on every value from 10⁶ up | "1.0e+31" from 10⁹ up |
| B8 | dmd-timing | The axis title runs through the "100 ms" tick label | Screenshot at both widths | Wider left margin |
| B9 | rare-earth-doped, fiber-amplifier, optical-density, libs-analysis, vacuum-photodiode | Presets fill in values such as 0.056999999999999995 and 92.00000000000001 | Unit conversions in floating point, written to the field and the URL | Six significant figures |
| B10 | birefringence-imaging | The hole radius changes nothing at all | The image spans ±4a and the Kirsch field depends on r/a only | The note gives the width in mm and says the pattern scales with the hole |

`tests/simple-chart.test.ts` covers B1 (no page may give a log axis a range of exponents), B3, B6 and B7.

Rejected in pass 2: overflow at 390 px on 28 pages and charts that seemed empty (measured before the page had settled),
overlapping bar labels on polarizer-types, birefringent-polarizer and specialty-fiber (rotated labels whose boxes
overlap, not their text).

## Raman gain default

srs-threshold's default Raman gain is now 6.45 × 10⁻¹⁴ m/W (10⁻¹³ m/W at 1 µm, scaled by 1/λ to 1550 nm), as
nonlinear-effects computes it; it was 6.5 × 10⁻¹⁴. The default threshold rises by 0.78 %. The owner approved the change.
The golden check keeps its values and now names its gain of 6.5 × 10⁻¹⁴ as an input. Both pages give 0.937 W for 80 km
of single-mode fibre, and `tests/cross-page-consistency.test.ts` compares them.

## Seen and left alone

- Inputs without effect at the defaults, because another input switches their term off. Each one changes the result once
  that input is set: humidity (environmental-stability, with a humidity exponent), τ₂ (time-resolved, with a second
  fraction; afterpulsing, with a second trap), fibre index (splice-loss, with a gap), relaxation and temperature
  (two-dimensional, with a waiting time), Brillouin bandwidth (nonlinear-effects, with a source linewidth), temperature
  coefficient (optical-activity, away from 20 °C), retardance (mueller-polarimetry, with the axis turned), divergence
  (enclosure-class, for a wide beam), bias 2 (polarization-scrambling, with a third stage and smaller amplitudes), share 4 (spectral-unmixing,
  with a fourth dye), light-sheet NA (3d-reconstruction, in light-sheet mode).
- streak-camera opens with a sweep speed of 157.33333333333334 mm/ns (9.44 mm in 60 ps). Rounding it changes a default,
  so it is left to the owner.
- Long options are cut by a few pixels in closed lists on near-infrared, slow-light, liquid-crystal-polarizer,
  lidar-safety, connector-insertion-loss and scanning-mpe. The open list shows them in full.
