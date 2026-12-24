# Review, December 2026: extreme inputs, second pass

Base: `31007be3`. Scope: all 415 calculators, each page and its agent tool. The first pass (`review-2026-12-extremes.md`)
changed one or two inputs at a time. This one changes all of them together, compares each page with its tool, and
checks simple textbook limits.

## Method

- **Sweep.** All inputs at their lower limits, all at their upper limits, and random mixes inside the limits, with every
  option of every list and fixed seeds. 993 114 accepted runs before the fixes and 806 711 after them; other
  runs were refused with a message. A few slow or many-option calculators hit a time limit and were swept in part.
- **Looked for.** Exceptions, NaN and Infinity, blank results without a reason, negative powers and lengths, shares above
  100 %, more energy out than in, temperatures below absolute zero, speeds above c, and answers slower than 2 s.
- **Page against tool.** Every page rendered with the same inputs as the tool: 26 656 renders before the fixes, 26 742 after.
  3 346 outputs were searched for in the page text.
- **Textbook limits.** 97 limits over all 11 categories: zero length, zero loss, no light, equal indices, normal
  incidence, Brewster's angle and similar (`tests/textbook-limits.test.ts`).
- Every candidate was run again by itself and traced to its line of code before it was fixed or rejected. The tests for
  X2 to X10 fail on the old code. For X1 the old time was measured on the rendered page, and X11 was seen there.

## Results

- No exception, NaN or Infinity in a tool answer. Slowest tool answer: 0.74 s.
- All 97 textbook limits hold.
- No page shows a value that contradicts its tool, apart from X2. 135 of the 3 346 outputs were not found on the page in every
  render. Those looked at were rounding, another unit, or a value the page doesn't show in that mode. Page and tool
  share their physics, so this comparison finds errors of units, limits and display, not errors of a shared formula.

## Findings

| ID | Page | Finding | Evidence | Fix |
|---|---|---|---|---|
| X1 | four-wave-mixing | The page freezes for a long lossy fibre | 12.7 s: the spectrum took 401 points of more than 10⁵ steps each | The spectrum is even about the pump, so half is computed, with at most 20 000 steps per point. 0.8 s at worst; the curve moved by at most 0.009 dB in 150 random cases. With ordinary loss the points are unchanged |
| X2 | four-wave-mixing | The tool gives a peak gain where no wavelength is phase matched; the page shows a dash | β₂ > 0 with β₄ = 0: κ = 0 is never reached, yet the tool returned cosh²(γPL) | No value in the tool either, with the reason |
| X3 | fiber-amplifier, rare-earth-doped | More power out than in, up to 5.4 times, without a warning | The rate equations conserve photons, so photons moved to the shorter wavelength gain energy | A warning on page and tool |
| X4 | dark-current, gain-temperature | Temperatures down to −812 °C and −1549 °C | A crossover or breakdown temperature extrapolated below absolute zero | No value, with the reason |
| X5 | terahertz-spectroscopy | Transmission of 125 % without a fitting warning | n = 1, α = 5 cm⁻¹, 0.01 THz, 0.1 mm: κ is as large as n in a very thin slab, where the single-pass formula fails | A warning |
| X6 | stress-measurement | Strain of more than 100 %, from a bow larger than the measured radius | κ = 2h/a² is for a shallow bow. At h = 0.1a it is 1 % above the sphere's 2h/(a² + h²) | A warning above h = 0.1a, and one above 100 % strain |
| X7 | coating-stress | Radius of curvature smaller than the substrate is thick, without a warning | σ = −10 GPa, 500 nm on 0.01 mm with E = 0.1 GPa: κ = −1.5 × 10⁶ m⁻¹ | A warning |
| X8 | geiger-mode-avalanche | Dark count rates far above 1/dead time without a comment | Up to 10³⁰⁰ counts/s | A warning |
| X9 | optical-parametric-oscillator | Single-pass gain up to 10¹⁰⁶ % without a comment | Pump far above threshold; the model has no pump depletion | A note from ten times threshold on |
| X10 | sum-frequency, difference-frequency, optical-parametric-amplifier, diode-laser-resonator, four-wave-mixing, coupling-efficiency, fiber-taper, receiver-fov, pump-probe, terahertz-spectroscopy | Blank results without a reason, or beside an unrelated warning | Δk = 0, no recombination, no loss at all, no noise at all, an underflow or overflow | Each says why |
| X11 | photon-counting | "recorded 0.000 of 0.000 Mcps" at low rates | The unit was fixed | Mcps, kcps or cps by size |

`tests/extreme-mixes.test.ts` keeps a smaller sweep of all calculators with fixed seeds, and a test for each finding.

X1 was then measured in Chromium. With the page as in the table above, a keystroke in a long lossy fibre still blocked the page for
up to 0.46 s, and up to 1.9 s with the processor slowed four times, as on a phone. The spectrum of such a fibre is now computed with
segments that grow as the pump decays. A keystroke takes at most 0.20 s and 0.94 s in the same worst case, and 40–50 ms and 160–210 ms
for the first case of the table. The curve is within 0.04 dB of the full result in 360 random cases; the numbers above the chart don't change.

No default, reference value, golden value or tolerance changed. X2 is the one place where a tool answer at ordinary inputs
changes: from a number to no value, as the page already had it.

## Open questions

None new. No fault found here needs a changed formula.

## Rejected

- Signed by definition: heat, dispersion, delays, retardance, Stokes parameters, angles, curvature, dn/dT, gain and
  margins in dB.
- Above one by definition: finesse, optical density, round-trip loss as −ln R, threshold inversion and required powers
  above what is available, relative errors, code overhead.
- Efficiencies above 100 % that already carry a warning (thin-disk-laser and other lasers).
- Group velocity above c (slow-light): fast light in the model, and the page says so.
- Antenna gain below 0 dBi (optical-antenna): the efficiency input of 1 % is part of the gain.
- Blank results explained by a warning that doesn't name the output, such as a wavelength outside a Sellmeier fit.
- Rounding residue such as −10⁻¹³ dB or a residual pump of 1.00000001 mW for 1 mW.
