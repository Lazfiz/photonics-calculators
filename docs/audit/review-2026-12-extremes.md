# Review, December 2026: extreme inputs, and four unverified values

Base: `origin/main` at `740a9e67`. Scope: every calculator that has an API schema, at the ends of its input ranges and in
between, plus notes N3–N6 of `review-2026-12.md`. The page and the API share the schema's physics, so a fault found there
was then looked up on the page.

## Method

- **Sweep.** Each input at its minimum, maximum, zero and a grid in between, with every option of every list; every pair
  of inputs at all four combinations of their range ends: about 110 000 runs. Where the set of blank results or
  the number of warnings changed between two grid points, the change was bisected: another 250 000 runs.
  The rerun on the fixed code had a time limit per page, so eight pages with many options or slow models were swept in part.
- **Looked for.** Exceptions, blank results without a reason, shares outside 0–100 %, signs that can't be right, inputs
  that stop having an effect, and input limits that differ between page and schema.
- **Pass 2.** Every candidate was run again by itself and traced to its line of code before it was fixed or rejected.

## Findings

| ID | Page | Finding | Evidence | Fix |
|---|---|---|---|---|
| E1 | solar-protection, ir-blocking, uv-blocking, cold-mirror | Two almost equal indices use up the memory and stop the process; the API accepts them | n_H = 1.45000008 over n_L = 1.45 needs 25 million stacks. The list was built before it was checked for being too long | The stacks are counted first and the list is not built if there are too many |
| E2 | environmental-stability | Transmission of 361 %, or 10⁷⁸ %, or below zero | Above a cleanliness level of about 1300 the particles would cover more than the surface, and (1 − obscuration)ⁿ was still computed | No transmission, with the reason |
| E3 | slab-laser, solid-state-laser-resonator, thin-disk-laser, dye-laser-resonator | Slope efficiency up to 254 % without a warning | The laser wavelength may be set below the pump wavelength, which breaks energy conservation | A warning, as fiber-laser already has |
| E4 | slab-laser | A slope efficiency although the beam leaks out of the slab and no output is given | Below the critical angle | No slope there either |
| E5 | splice-loss | The loss is blank at some gap indices, such as 1.0905 | The sum over the reflections rounds to 1 + 10⁻¹⁶, and the loss of a transmission above 1 is undefined | Cut off at 1, its exact upper bound |
| E6 | eye-safe-wavelength | All 14 results are blank at the longest pulse width | 30 000 s converted to ns and back is 4 × 10⁻¹² s above the limit | The limit is applied in seconds |
| E7 | mueller-matrix, mueller-polarimetry | No degree of polarization close to crossed polarizers | S₀ is then a small difference, and rounding puts the ratio above 1 | Cut off at 1 |
| E8 | bend-insensitive, macro-bending-loss, mode-field-diameter | elastoOptic = 0.5 silently means "off" in the API | It is a switch, given as a number from 0 to 1 | Any value but 0 and 1 is refused |
| E9 | connector-insertion-loss, connector-return-loss, fiber-amplifier, electron-spectroscopy, phase-correction, ir-blocking, uv-blocking, cold-mirror, waveplate-order, waveplate-thickness, circular-dichroism, diode-laser-resonator, slab-laser, optical-parametric-amplifier, ellipsometry-measurement | Blank results without a reason | Zero birefringence, zero absorbance, two perfect mirrors, an underflow, N = M points, a negative ⟨k⟩ and similar | Each says why |
| E10 | connector-return-loss | "∞ (no index step)" where there is an index step | The reflection of a steep facet underflows to zero | "∞ (too small)" |
| E11 | well-capacity, sndr | Negative usable bits without a comment | Read noise above the full well; SINAD below 1.76 dB | A warning |

`tests/extreme-inputs.test.ts` keeps a smaller sweep of all calculators and has a test for E1 and E5–E8. On the old code it
fails for E1, E2, E3, E6 and E9.

No default and no reference value changed.

## The four unverified values

- **N3, mirror speed 0.6329 cm/s (ftir-resolution): confirmed as the speed of the mirror.** The OMNIC User's Guide, version 7.3
  (Thermo Electron, 2006), p. 185, gives frequency = 2 × mirror velocity × wavenumber and works the case: 10 kHz =
  2 × 0.633 cm/s × 7900 cm⁻¹. The example's 10 kHz and its scan time L/(2v) = 1.58 s are right.
- **N4, dn/dT of N-SF11 (optical-glass-catalog): confirmed.** The six coefficients, n_d and V_d equal SCHOTT's Zemax
  catalogue of 2017-01-20, read as transcribed by the refractiveindex.info database on GitHub
  (`specs/schott/optical/N-SF11.yml`). So do those of the other nine SCHOTT glasses on the page.
- **N5, shape function of an elliptical core (birefringence-fiber): confirmed by derivation.** G(V) was derived again from the
  scalar mode of a slightly elliptical core with the first-order polarization correction at its boundary. It agrees with
  the Sakai–Kimura expression to ten digits at V = 0.8, 1.2, 1.8, 2, 2.4, 3 and 5 (0.4895316141 at V = 1.8). The 1981
  paper itself was not read.
- **N6, silicon absorption (quantum-efficiency): confirmed.** All 121 values of n and k equal Table 1 of Green, Sol. Energy Mater.
  Sol. Cells 92, 1305 (2008), read as transcribed by the same database (`main/Si/nk/Green-2008.yml`).

## Rejected in pass 2

- Signed or larger-than-one by definition: angles, stresses, Stokes parameters, finesse, optical depth, contrast, spillover
  relative to another channel, relative errors and round-trip losses in nepers.
- No case with R + T above 1, and no exception other than E1.
- phase-correction finds the centreburst at sample −1: with the default offset and phase the peak is there.
- fourier-transform, terahertz-spectroscopy and ber: the page limits differ from the schema's, but the schema's `validate` or the
  page itself handles the difference.

## Seen and left alone

- Very large numbers that follow from the formula: optical-parametric-amplifier's gain without a seed (no depletion to
  warn about) and sputtering-deposition's thermalisation energy at high pressure.
- Counts such as connectors, passes and loops are rounded to whole numbers, mostly without a message.
- nonlinear-effects accepts wavelengths from 1 nm on the page and from 500 nm in the API.
