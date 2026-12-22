# Review, December 2026: page text and cross-page agreement

Base: `origin/main` at `522e4aa4`. Scope:

1. The text on all 415 calculator pages: introductions, model notes, formulas and explanations, chart captions, labels
   and the numbers shown with the default inputs.
2. Quantities that several pages compute: do they give the same number for the same inputs, and if not, does the page
   say why?

Not repeated: the worked examples (`review-2026-12.md`) and unchanged code already covered in `fable-2026-11-*.md`.

## Method

- **Reading.** Every page-client was rendered server-side with its default inputs, and its text read together with the
  registry's description, introduction and model note. Formulas were checked against the number next to them.
- **Display faults.** A script searched the same text for signed zeros, long floats, percentages above 10⁶, exponents
  on prefixed units, doubled punctuation and subscripts flattened into the symbol ("nsub").
- **Cross-page comparison.** About 165 groups of outputs were run through the schemas (the path the API takes) with
  matching inputs, and their SI values compared. Differences were traced to the definition, the model or the inputs.
- **Pass 2.** Each candidate was reproduced from the source or by calculation before it was accepted.

## Pages checked

| Category | Pages | Findings |
|---|---|---|
| detectors | 54 | T8, T10 |
| fiber-optics | 47 | T5, T10 |
| free-space-comms | 26 | X1, X2 |
| imaging | 61 | T4, T7, T9, T11, X3 |
| laser-safety | 40 | none |
| materials | 27 | T1, T2, T12 |
| polarization | 33 | T6 |
| spatial-light-modulators | 4 | none |
| spectroscopy | 41 | none |
| thin-film | 45 | T3, T10 |
| wave-optics | 37 | none |

## Text findings

No physics, result, golden or reference value changes.

| ID | Page | Finding | Evidence | Fix |
|---|---|---|---|---|
| T1 | diamond-optics | The text said Palik's index is interpolated "linearly in wavelength" | `diamondIndex` interpolates in 1/λ², as the model note says | "linearly in 1/λ²" |
| T2 | raman-scattering | The model note says ±40 % between 532 and 1064 nm, the text said ±50 % | The two measurements differ by 2×, so their middle is √2 (+41 %, −29 %) from each | ±40 % in both |
| T3 | protected-silver | "R falls to about 5 % near 310 nm and is under 80 % below about 345 nm" | Bare Ag from the page's own data: 4.4 % at 311 nm, and under 80 % up to 348 nm | "about 4 %", "about 350 nm" |
| T4 | 3d-reconstruction, confocal-pin-hole, confocal-resolution, light-sheet | The formula shows 0.51 λ/NA, the number beside it uses 0.5145 | Half-maximum of (2J₁(v)/v)²: 0.51450 λ/NA | 0.514, as on the Airy pages |
| T5 | multi-core | The model note says the elasto-optic factor is ≈ 1.27, the page text 1.26 | 1/(1 − p_e) = 1.2555 at n = 1.45, 1.264 at 1.468 | ≈ 1.26 in the note |
| T6 | polarizer-extinction | "T_perpendicular 9.50e-2" has no unit beside "T_parallel 95.0%"; "Contrast at 0°" does not say of what | The value is in percent; the schema's label is T∥/T(θ) | "%" added; "Contrast T∥/T(θ) at 0°" |
| T7 | afocal | Shows "-0.0000 dpt" for an afocal system | Rounding error with a sign | Zero has no sign |
| T8 | vacuum-photodiode | Buttons read "0.00030000000000000003" and "92.00000000000001 fA/cm²" | Floating-point division | Three significant figures |
| T9 | fluorescence-spectra, optical-coherence, second-harmonic-generation, sum-frequency-microscopy | "230520328.88 %", "6.000e+4 nW", "1.75e+1 µW", "7.92e+5 pW" | Read on the page | 2,310,000×, 60.00 µW, 17.5 µW, 792 nW |
| T10 | sndr, thermal-noise, uniformity, well-capacity, double-layer-ar, partial-reflector, quarter-wave, dispersion-comp | Subscripts run into the symbol: "√(nsub/ninc)", "Nwell·q/Vswing", "√(4kBTRΔf)", "DDCF" | Read on the page | n_sub, N_well, k_B, D_DCF |
| T11 | registration, spinning-disk | A sentence said twice; "pinholes: Each beam" | Read on the page | Removed; lower case |
| T12 | brillouin-scattering, thermal-conductivity-optics | "6th ed..", "3 µm.)." | A source that ends in a full stop | One full stop |

Rejected in pass 2: "Linear , ψ" on jones-calculus (the space came from the reading script, not the page), the 1.25 and
1.26 R of the other bend pages (1.2529 at n = 1.444, 1.2637 at 1.468: both are right for their index).

## Cross-page findings

| ID | Pages | Difference | Fix |
|---|---|---|---|
| X1 | scintillation / aperture-averaging | Same link, 10 cm aperture: scintillation uses the all-regime interpolation, which averages too little for d² ≫ 1 (1.8× at 10 cm, 1 km). Only aperture-averaging said so | scintillation states it and names the other page |
| X2 | wavelength-selection / classification | wavelength-selection ranks 1310 nm first on the IEC limit of 0.5 W; the laser-safety pages also show the EU A11 skin limit of about 0.095 W | The page mentions it, as unverified (the A11 text was not read), and that it costs about 5 points. 1310 nm stays first with the default inputs |
| X3 | super-resolution, cleared-tissue / airy-disk, confocal | λ/(2NA) was labelled "lateral FWHM"; the Airy FWHM is 0.514 λ/NA, 2.9 % larger | Label "lateral λ/(2NA)"; both pages state the difference |

Everything else agrees, or differs for a reason the page gives:

| Quantity | Result |
|---|---|
| Airy FWHM and radius, axial FWHM, two- and three-photon spot, MTF cutoff, OCT resolution | Equal (0.61 against 1.22/2 of the Bessel zero: 0.03 %) |
| Rayleigh range, cavity waist and position, finesse, FSR | Equal |
| Peak power of a pulse | Gaussian 0.94, sech² 0.88, rectangular 1 × E/τ; each page names its shape |
| Critical power, collapse distance, γ, effective length, SBS threshold, Brillouin shift | Equal |
| SRS threshold | 0.75 %: srs-threshold's default gain is 6.5 × 10⁻¹⁴ m/W, nonlinear-effects computes 6.45 × 10⁻¹⁴ from 10⁻¹³/λ, which srs-threshold shows as well |
| Parametric gain, OPA and OPO | √2: on-axis and mean intensity, stated on the page (open question 5 of `fable-2026-11-summary.md`) |
| V number, cutoff, bend loss, D(λ), splice and connector loss, FBG | Equal (connector's angular loss once the gap index matches) |
| Mode-field diameter | Marcuse's fit 10.08 µm on five pages, Petermann II 9.89 µm on four (two show both); each is labelled |
| r₀, Rytov variance, point scintillation index, fade probability, Kim's law, free-space loss | Equal |
| MPE, narrow-beam power, OD, NOHD, Class 1 and Class 2 limits, hazard distances | Equal; Class 2 is 1 mW by the standard, 0.98 mW from the MPE |
| Responsivity, shot, Johnson and kTC noise, excess noise, band gaps, silicon QE | Equal |
| Quartz Δn and wave plates, calcite walk-off, Stokes angles, handedness, Brewster's angle | Equal; walk-off has a sign on double-refraction and none on crystal-properties, and both labels say so |
| Quarter-wave and stack reflectance, stop-band edges, passband width, Stoney curvature | Equal |
| Index of silica, diamond, N-BK7 and Ge, group index, Beer–Lambert, blackbody, FTIR and grating resolution | Equal |

`tests/cross-page-consistency.test.ts` now checks 23 of these quantities on every CI run.

## Seen and left alone

- Negative results on many pages use the ASCII hyphen ("-0.5000×") and the formulas the minus sign. Looks only; it
  would touch most page-clients.
- interference-conditions writes the path difference 2nd, which can be read as "second". Standard notation.
- srs-threshold's default Raman gain could follow the 1/λ rule (6.45 × 10⁻¹⁴ at 1550 nm). That moves the default
  result by 0.75 %, so it is left to the owner. (Approved and changed in `review-2026-12-browser.md`.)
- The A11 limit stays unverified until someone reads EN 60825-1:2014/A11:2021.
